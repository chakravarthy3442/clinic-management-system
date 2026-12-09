import { Router } from 'express';
import { z } from 'zod';
import { logAudit } from '../lib/audit.js';
import { generateSequentialCode, generateTreatmentPlanCode } from '../lib/codes.js';
import { prisma } from '../lib/prisma.js';
import { broadcastEvent } from '../lib/ws.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/catalog', async (req, res, next) => {
  try {
    const activeOnly = req.query.active === 'true';
    const treatments = await prisma.treatment.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      orderBy: { treatmentCode: 'asc' },
    });
    res.json({ treatments });
  } catch (err) {
    next(err);
  }
});

const treatmentCatalogSchema = z.object({
  name: z.string().trim().min(2),
  category: z.string().trim().min(2),
  description: z.string().trim().min(2),
  durationMinutes: z.coerce.number().int().min(10).default(45),
  price: z.coerce.number().min(0),
  isActive: z.boolean().optional().default(true),
});

router.post('/catalog', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const data = treatmentCatalogSchema.parse(req.body);
    const treatmentCode = await generateSequentialCode('SPC-TRT-', 3, async (p) => {
      const last = await prisma.treatment.findFirst({
        where: { treatmentCode: { startsWith: p } },
        orderBy: { treatmentCode: 'desc' },
        select: { treatmentCode: true },
      });
      return last?.treatmentCode ?? null;
    });

    const treatment = await prisma.treatment.create({
      data: { treatmentCode, ...data },
    });

    await logAudit({
      req,
      action: 'TREATMENT_CATALOG_CREATED',
      entityType: 'Treatment',
      entityId: treatment.id,
      summary: `Created treatment service ${treatment.name} (₹${treatment.price})`,
    });

    res.status(201).json({ treatment });
  } catch (err) {
    next(err);
  }
});

router.patch('/catalog/:id', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const data = treatmentCatalogSchema.partial().parse(req.body);
    const treatment = await prisma.treatment.update({
      where: { id: String(req.params.id) },
      data,
    });
    await logAudit({
      req,
      action: 'TREATMENT_CATALOG_UPDATED',
      entityType: 'Treatment',
      entityId: treatment.id,
      summary: `Updated treatment service ${treatment.name}`,
    });
    res.json({ treatment });
  } catch (err) {
    next(err);
  }
});

router.get('/therapists', async (_req, res, next) => {
  try {
    const therapists = await prisma.user.findMany({
      where: { isActive: true, role: { name: 'THERAPIST' } },
      select: { id: true, fullName: true, phone: true, email: true },
    });
    res.json({ therapists });
  } catch (err) {
    next(err);
  }
});

router.get('/plans', async (req, res, next) => {
  try {
    const patientId = req.query.patientId as string | undefined;
    const doctorId =
      req.user!.roleName === 'DOCTOR'
        ? req.user!.doctorId || undefined
        : (req.query.doctorId as string | undefined);

    const plans = await prisma.treatmentPlan.findMany({
      where: {
        ...(patientId ? { patientId } : {}),
        ...(doctorId ? { doctorId } : {}),
      },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true, phone: true } },
        doctor: { select: { id: true, fullName: true } },
        treatment: true,
        assignedTherapist: { select: { id: true, fullName: true } },
        sessions: { orderBy: { sessionNumber: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ plans });
  } catch (err) {
    next(err);
  }
});

const createPlanSchema = z.object({
  patientId: z.string().min(1),
  doctorId: z.string().optional(),
  consultationId: z.string().optional().nullable(),
  treatmentId: z.string().optional().nullable(),
  treatmentName: z.string().trim().min(2),
  treatmentDescription: z.string().trim().optional().nullable(),
  numberOfSessions: z.coerce.number().int().min(1).max(60).default(1),
  sessionFrequency: z.string().trim().default('Daily'),
  startDate: z.string().min(10),
  expectedEndDate: z.string().optional().nullable(),
  instructions: z.string().trim().optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  assignedTherapistId: z.string().optional().nullable(),
  therapistName: z.string().trim().optional().nullable(),
});

router.post('/plans', requireRoles('DOCTOR', 'RECEPTIONIST', 'ADMIN'), async (req, res, next) => {
  try {
    const data = createPlanSchema.parse(req.body);
    let doctorId = req.user!.roleName === 'DOCTOR' ? req.user!.doctorId : data.doctorId;
    if (!doctorId) {
      const firstDoc = await prisma.doctor.findFirst({ where: { isActive: true } });
      if (!firstDoc) {
        res.status(400).json({ error: 'An active doctor must be selected for a treatment plan.' });
        return;
      }
      doctorId = firstDoc.id;
    }

    const planCode = await generateTreatmentPlanCode();
    const start = new Date(`${data.startDate.slice(0, 10)}T00:00:00.000Z`);
    const dayStep = data.sessionFrequency.toLowerCase().includes('alternate')
      ? 2
      : data.sessionFrequency.toLowerCase().includes('week')
        ? 7
        : 1;

    let therapistName = data.therapistName || null;
    if (data.assignedTherapistId && !therapistName) {
      const th = await prisma.user.findUnique({
        where: { id: data.assignedTherapistId },
        select: { fullName: true },
      });
      therapistName = th?.fullName ?? null;
    }

    const sessionsData = Array.from({ length: data.numberOfSessions }, (_, i) => {
      const d = new Date(start.getTime() + i * dayStep * 24 * 60 * 60 * 1000);
      return {
        sessionNumber: i + 1,
        scheduledDate: d,
        scheduledTime: '10:30',
        therapistId: data.assignedTherapistId || null,
        therapistName: therapistName || 'Ayurveda Therapy Staff',
      };
    });

    const plan = await prisma.treatmentPlan.create({
      data: {
        planCode,
        patientId: data.patientId,
        doctorId,
        consultationId: data.consultationId || null,
        treatmentId: data.treatmentId || null,
        treatmentName: data.treatmentName,
        treatmentDescription: data.treatmentDescription || null,
        numberOfSessions: data.numberOfSessions,
        sessionFrequency: data.sessionFrequency,
        startDate: start,
        expectedEndDate: data.expectedEndDate
          ? new Date(data.expectedEndDate)
          : sessionsData[sessionsData.length - 1].scheduledDate,
        instructions: data.instructions || null,
        followUpDate: data.followUpDate ? new Date(data.followUpDate) : null,
        assignedTherapistId: data.assignedTherapistId || null,
        status: 'PLANNED',
        sessions: { create: sessionsData },
      },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true } },
        doctor: { select: { id: true, fullName: true } },
        sessions: { orderBy: { sessionNumber: 'asc' } },
      },
    });

    await logAudit({
      req,
      action: 'TREATMENT_PLAN_CREATED',
      entityType: 'TreatmentPlan',
      entityId: plan.id,
      summary: `Created treatment plan ${plan.planCode} (${plan.treatmentName}) for ${plan.patient.fullName}`,
    });

    broadcastEvent('treatment:updated', { planId: plan.id });

    res.status(201).json({ plan });
  } catch (err) {
    next(err);
  }
});

const sessionPatchSchema = z.object({
  status: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'MISSED']).optional(),
  scheduledDate: z.string().optional(),
  scheduledTime: z.string().optional(),
  therapistName: z.string().trim().optional(),
  outcomeNotes: z.string().trim().optional(),
});

router.patch(
  '/sessions/:sessionId',
  requireRoles('DOCTOR', 'RECEPTIONIST', 'ADMIN', 'THERAPIST'),
  async (req, res, next) => {
    try {
      const data = sessionPatchSchema.parse(req.body);
      const updated = await prisma.treatmentSession.update({
        where: { id: String(req.params.sessionId) },
        data: {
          status: data.status,
          scheduledDate: data.scheduledDate ? new Date(data.scheduledDate) : undefined,
          scheduledTime: data.scheduledTime,
          therapistName: data.therapistName,
          outcomeNotes: data.outcomeNotes,
          completedAt: data.status === 'COMPLETED' ? new Date() : undefined,
        },
      });

      // Automatically sync parent TreatmentPlan status
      const allSessions = await prisma.treatmentSession.findMany({
        where: { treatmentPlanId: updated.treatmentPlanId },
      });
      const completedCount = allSessions.filter((s) => s.status === 'COMPLETED').length;
      const planStatus =
        completedCount === allSessions.length
          ? 'COMPLETED'
          : completedCount > 0 || allSessions.some((s) => s.status === 'IN_PROGRESS')
            ? 'IN_PROGRESS'
            : 'PLANNED';

      await prisma.treatmentPlan.update({
        where: { id: updated.treatmentPlanId },
        data: { status: planStatus },
      });

      broadcastEvent('treatment:updated', { planId: updated.treatmentPlanId });

      res.json({ session: updated });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
