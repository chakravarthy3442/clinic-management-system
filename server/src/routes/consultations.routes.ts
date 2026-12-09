import { Router } from 'express';
import { z } from 'zod';
import { logAudit } from '../lib/audit.js';
import { generateConsultationCode } from '../lib/codes.js';
import { createNotification } from '../lib/notifications.js';
import { prisma } from '../lib/prisma.js';
import { broadcastEvent } from '../lib/ws.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

// Strict RBAC: Receptionists cannot access consultation notes or diagnoses
router.use(requireRoles('DOCTOR', 'ADMIN'));

router.get('/', async (req, res, next) => {
  try {
    const patientId = req.query.patientId as string | undefined;
    const status = req.query.status as 'DRAFT' | 'FINALIZED' | undefined;
    const doctorIdQuery = req.query.doctorId as string | undefined;
    const doctorId =
      req.user!.roleName === 'DOCTOR' ? req.user!.doctorId || '__none__' : doctorIdQuery;

    const consultations = await prisma.consultation.findMany({
      where: {
        ...(doctorId ? { doctorId } : {}),
        ...(patientId ? { patientId } : {}),
        ...(status ? { status } : {}),
      },
      include: {
        patient: {
          select: { id: true, patientCode: true, fullName: true, age: true, gender: true, phone: true },
        },
        doctor: {
          select: { id: true, fullName: true, qualification: true, specialization: true },
        },
        appointment: {
          select: { id: true, appointmentCode: true, appointmentDate: true, timeSlot: true, status: true },
        },
        prescriptions: {
          select: { id: true, prescriptionCode: true, status: true, prescriptionDate: true },
        },
      },
      orderBy: { consultationDate: 'desc' },
    });

    res.json({ consultations });
  } catch (err) {
    next(err);
  }
});

router.get('/follow-ups', async (req, res, next) => {
  try {
    const doctorId =
      req.user!.roleName === 'DOCTOR'
        ? req.user!.doctorId || '__none__'
        : (req.query.doctorId as string | undefined);

    const followUps = await prisma.consultation.findMany({
      where: {
        ...(doctorId ? { doctorId } : {}),
        followUpDate: { not: null },
      },
      include: {
        patient: {
          select: { id: true, patientCode: true, fullName: true, phone: true, age: true, gender: true },
        },
        doctor: { select: { id: true, fullName: true } },
      },
      orderBy: { followUpDate: 'asc' },
    });

    res.json({ followUps });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const consultation = await prisma.consultation.findUnique({
      where: { id: req.params.id },
      include: {
        patient: true,
        doctor: true,
        appointment: true,
        notes: { orderBy: { createdAt: 'desc' } },
        prescriptions: { include: { medicines: true } },
        treatmentPlans: { include: { sessions: true } },
      },
    });

    if (!consultation) {
      res.status(404).json({ error: 'Consultation not found.' });
      return;
    }

    if (
      req.user!.roleName === 'DOCTOR' &&
      consultation.doctorId !== req.user!.doctorId
    ) {
      res.status(403).json({ error: 'You cannot access another doctor’s consultation record.' });
      return;
    }

    res.json({ consultation });
  } catch (err) {
    next(err);
  }
});

const consultationSchema = z.object({
  patientId: z.string().min(1),
  appointmentId: z.string().optional().nullable(),
  chiefComplaints: z.string().trim().min(2),
  symptoms: z.string().trim().min(2),
  symptomDuration: z.string().trim().optional().nullable(),
  relevantMedicalHistory: z.string().trim().optional().nullable(),
  examinationFindings: z.string().trim().optional().nullable(),
  prakritiAssessment: z.string().trim().optional().nullable(),
  vataAssessment: z.string().trim().optional().nullable(),
  pittaAssessment: z.string().trim().optional().nullable(),
  kaphaAssessment: z.string().trim().optional().nullable(),
  diagnosis: z.string().trim().optional().nullable(),
  clinicalNotes: z.string().trim().optional().nullable(),
  treatmentRecommendations: z.string().trim().optional().nullable(),
  dietaryAdvice: z.string().trim().optional().nullable(),
  lifestyleRecommendations: z.string().trim().optional().nullable(),
  followUpInstructions: z.string().trim().optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  status: z.enum(['DRAFT', 'FINALIZED']).optional().default('DRAFT'),
});

router.post('/', requireRoles('DOCTOR'), async (req, res, next) => {
  try {
    if (!req.user!.doctorId) {
      res.status(403).json({ error: 'Doctor profile is required to create consultations.' });
      return;
    }
    const data = consultationSchema.parse(req.body);
    const consultationCode = await generateConsultationCode();
    const isFinalized = data.status === 'FINALIZED';

    const consultation = await prisma.$transaction(async (tx) => {
      const created = await tx.consultation.create({
        data: {
          consultationCode,
          patientId: data.patientId,
          doctorId: req.user!.doctorId!,
          appointmentId: data.appointmentId || null,
          chiefComplaints: data.chiefComplaints,
          symptoms: data.symptoms,
          symptomDuration: data.symptomDuration || null,
          relevantMedicalHistory: data.relevantMedicalHistory || null,
          examinationFindings: data.examinationFindings || null,
          prakritiAssessment: data.prakritiAssessment || null,
          vataAssessment: data.vataAssessment || null,
          pittaAssessment: data.pittaAssessment || null,
          kaphaAssessment: data.kaphaAssessment || null,
          diagnosis: data.diagnosis || null,
          clinicalNotes: data.clinicalNotes || null,
          treatmentRecommendations: data.treatmentRecommendations || null,
          dietaryAdvice: data.dietaryAdvice || null,
          lifestyleRecommendations: data.lifestyleRecommendations || null,
          followUpInstructions: data.followUpInstructions || null,
          followUpDate: data.followUpDate ? new Date(data.followUpDate) : null,
          status: data.status,
          finalizedAt: isFinalized ? new Date() : null,
        },
        include: {
          patient: { select: { id: true, patientCode: true, fullName: true } },
          doctor: { select: { id: true, fullName: true } },
        },
      });

      if (data.appointmentId) {
        await tx.appointment.update({
          where: { id: data.appointmentId },
          data: {
            status: isFinalized ? 'COMPLETED' : 'WITH_DOCTOR',
            startedAt: new Date(),
            ...(isFinalized ? { completedAt: new Date() } : {}),
          },
        });
      }

      return created;
    });

    await logAudit({
      req,
      action: isFinalized ? 'CONSULTATION_FINALIZED' : 'CONSULTATION_CREATED',
      entityType: 'Consultation',
      entityId: consultation.id,
      summary: `${isFinalized ? 'Finalized' : 'Saved draft'} consultation ${consultation.consultationCode} for ${consultation.patient.fullName}`,
    });

    if (isFinalized && consultation.followUpDate) {
      await createNotification({
        recipientUserId: req.user!.id,
        title: 'Follow-up Scheduled',
        message: `Follow-up reminder set for ${consultation.patient.fullName} on ${consultation.followUpDate.toISOString().slice(0, 10)}.`,
        category: 'FOLLOW_UP',
        referenceType: 'Consultation',
        referenceId: consultation.id,
      });
    }

    broadcastEvent('consultation:updated', {
      consultationId: consultation.id,
      appointmentId: consultation.appointmentId,
    });

    res.status(201).json({ consultation });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireRoles('DOCTOR'), async (req, res, next) => {
  try {
    const existing = await prisma.consultation.findUnique({
      where: { id: String(req.params.id) },
      include: { patient: { select: { fullName: true } } },
    });

    if (!existing) {
      res.status(404).json({ error: 'Consultation not found.' });
      return;
    }
    if (existing.doctorId !== req.user!.doctorId) {
      res.status(403).json({ error: 'You can only edit your own consultation records.' });
      return;
    }
    if (existing.status === 'FINALIZED') {
      res.status(400).json({
        error: 'Finalized consultations are locked. Add an addendum note instead.',
      });
      return;
    }

    const data = consultationSchema.partial().parse(req.body);
    const isFinalized = data.status === 'FINALIZED';

    const updated = await prisma.$transaction(async (tx) => {
      const c = await tx.consultation.update({
        where: { id: existing.id },
        data: {
          ...data,
          followUpDate:
            data.followUpDate === undefined
              ? undefined
              : data.followUpDate
                ? new Date(data.followUpDate)
                : null,
          finalizedAt: isFinalized ? new Date() : undefined,
        },
        include: {
          patient: { select: { id: true, patientCode: true, fullName: true } },
          doctor: { select: { id: true, fullName: true } },
        },
      });

      if (isFinalized && c.appointmentId) {
        await tx.appointment.update({
          where: { id: c.appointmentId },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });
      }
      return c;
    });

    await logAudit({
      req,
      action: isFinalized ? 'CONSULTATION_FINALIZED' : 'CONSULTATION_UPDATED',
      entityType: 'Consultation',
      entityId: updated.id,
      summary: `Updated consultation ${updated.consultationCode} for ${updated.patient.fullName}`,
    });

    broadcastEvent('consultation:updated', { consultationId: updated.id });

    res.json({ consultation: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/finalize', requireRoles('DOCTOR'), async (req, res, next) => {
  try {
    const existing = await prisma.consultation.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) {
      res.status(404).json({ error: 'Consultation not found.' });
      return;
    }
    if (existing.doctorId !== req.user!.doctorId) {
      res.status(403).json({ error: 'Only the authoring doctor can finalize this consultation.' });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const c = await tx.consultation.update({
        where: { id: existing.id },
        data: { status: 'FINALIZED', finalizedAt: new Date() },
      });
      if (c.appointmentId) {
        await tx.appointment.update({
          where: { id: c.appointmentId },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });
      }
      return c;
    });

    await logAudit({
      req,
      action: 'CONSULTATION_FINALIZED',
      entityType: 'Consultation',
      entityId: updated.id,
      summary: `Finalized consultation ${updated.consultationCode}`,
    });

    broadcastEvent('consultation:updated', { consultationId: updated.id });

    res.json({ consultation: updated });
  } catch (err) {
    next(err);
  }
});

const noteSchema = z.object({
  noteType: z.enum(['CLINICAL', 'FOLLOW_UP', 'OBSERVATION', 'PRIVATE']).default('CLINICAL'),
  isRestricted: z.boolean().default(true),
  content: z.string().trim().min(2),
});

router.post('/:id/notes', requireRoles('DOCTOR'), async (req, res, next) => {
  try {
    const consultation = await prisma.consultation.findUnique({ where: { id: String(req.params.id) } });
    if (!consultation || consultation.doctorId !== req.user!.doctorId) {
      res.status(403).json({ error: 'Not authorized to add notes to this consultation.' });
      return;
    }
    const data = noteSchema.parse(req.body);
    const note = await prisma.consultationNote.create({
      data: {
        consultationId: consultation.id,
        authorDoctorId: req.user!.doctorId!,
        noteType: data.noteType,
        isRestricted: data.isRestricted,
        content: data.content,
      },
    });
    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

const followUpPatchSchema = z.object({
  followUpCompleted: z.boolean().optional(),
  followUpNotes: z.string().trim().optional(),
  followUpDate: z.string().optional(),
});

router.patch('/:id/follow-up', requireRoles('DOCTOR'), async (req, res, next) => {
  try {
    const consultation = await prisma.consultation.findUnique({ where: { id: String(req.params.id) } });
    if (!consultation || consultation.doctorId !== req.user!.doctorId) {
      res.status(403).json({ error: 'Not authorized to update this follow-up.' });
      return;
    }
    const data = followUpPatchSchema.parse(req.body);
    const updated = await prisma.consultation.update({
      where: { id: consultation.id },
      data: {
        followUpCompleted: data.followUpCompleted,
        followUpNotes: data.followUpNotes,
        followUpDate: data.followUpDate ? new Date(data.followUpDate) : undefined,
      },
    });
    res.json({ consultation: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
