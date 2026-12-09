import { Router } from 'express';
import { z } from 'zod';
import { logAudit } from '../lib/audit.js';
import { generatePrescriptionCode } from '../lib/codes.js';
import { prisma } from '../lib/prisma.js';
import { broadcastEvent } from '../lib/ws.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const medicineRowSchema = z.object({
  medicineId: z.string().optional().nullable(),
  medicineName: z.string().trim().min(1),
  ayurvedicFormulation: z.string().trim().optional().nullable(),
  dosage: z.string().trim().min(1),
  frequency: z.string().trim().min(1),
  duration: z.string().trim().min(1),
  route: z.string().trim().default('Oral'),
  instructions: z.string().trim().optional().nullable(),
});

const prescriptionSchema = z.object({
  patientId: z.string().min(1),
  consultationId: z.string().optional().nullable(),
  diagnosis: z.string().trim().optional().nullable(),
  dietaryRecommendations: z.string().trim().optional().nullable(),
  lifestyleInstructions: z.string().trim().optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  doctorNotes: z.string().trim().optional().nullable(),
  status: z.enum(['DRAFT', 'FINALIZED']).optional().default('DRAFT'),
  medicines: z.array(medicineRowSchema).min(1, 'At least one medicine row is required'),
});

router.get('/', async (req, res, next) => {
  try {
    const patientId = req.query.patientId as string | undefined;
    const role = req.user!.roleName;

    const where: Record<string, unknown> = {};
    if (patientId) where.patientId = patientId;
    if (role === 'DOCTOR' && req.user!.doctorId) {
      where.doctorId = req.user!.doctorId;
    } else if (role === 'RECEPTIONIST') {
      where.status = 'FINALIZED';
    }

    const prescriptions = await prisma.prescription.findMany({
      where,
      include: {
        patient: {
          select: { id: true, patientCode: true, fullName: true, age: true, gender: true, phone: true },
        },
        doctor: {
          select: {
            id: true,
            fullName: true,
            qualification: true,
            specialization: true,
            registrationNumber: true,
          },
        },
        consultation: { select: { id: true, consultationCode: true } },
        medicines: { orderBy: { sortOrder: 'asc' } },
      },
      orderBy: { prescriptionDate: 'desc' },
    });

    res.json({ prescriptions });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const prescription = await prisma.prescription.findUnique({
      where: { id: req.params.id },
      include: {
        patient: true,
        doctor: true,
        consultation: { select: { id: true, consultationCode: true, consultationDate: true } },
        medicines: { orderBy: { sortOrder: 'asc' } },
      },
    });

    if (!prescription) {
      res.status(404).json({ error: 'Prescription not found.' });
      return;
    }

    if (req.user!.roleName === 'RECEPTIONIST' && prescription.status !== 'FINALIZED') {
      res.status(403).json({ error: 'Draft prescriptions are not visible to receptionists.' });
      return;
    }
    if (
      req.user!.roleName === 'DOCTOR' &&
      prescription.doctorId !== req.user!.doctorId
    ) {
      res.status(403).json({ error: 'You cannot view another doctor’s private prescription.' });
      return;
    }

    res.json({ prescription });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRoles('DOCTOR'), async (req, res, next) => {
  try {
    if (!req.user!.doctorId) {
      res.status(403).json({ error: 'Doctor profile is required to issue prescriptions.' });
      return;
    }
    const data = prescriptionSchema.parse(req.body);
    const prescriptionCode = await generatePrescriptionCode();
    const isFinalized = data.status === 'FINALIZED';

    const prescription = await prisma.prescription.create({
      data: {
        prescriptionCode,
        patientId: data.patientId,
        doctorId: req.user!.doctorId,
        consultationId: data.consultationId || null,
        diagnosis: data.diagnosis || null,
        dietaryRecommendations: data.dietaryRecommendations || null,
        lifestyleInstructions: data.lifestyleInstructions || null,
        followUpDate: data.followUpDate ? new Date(data.followUpDate) : null,
        doctorNotes: data.doctorNotes || null,
        status: data.status,
        finalizedAt: isFinalized ? new Date() : null,
        medicines: {
          create: data.medicines.map((m, idx) => ({
            medicineId: m.medicineId || null,
            medicineName: m.medicineName,
            ayurvedicFormulation: m.ayurvedicFormulation || null,
            dosage: m.dosage,
            frequency: m.frequency,
            duration: m.duration,
            route: m.route || 'Oral',
            instructions: m.instructions || null,
            sortOrder: idx,
          })),
        },
      },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true } },
        doctor: { select: { id: true, fullName: true, qualification: true, registrationNumber: true } },
        medicines: { orderBy: { sortOrder: 'asc' } },
      },
    });

    await logAudit({
      req,
      action: isFinalized ? 'PRESCRIPTION_FINALIZED' : 'PRESCRIPTION_CREATED',
      entityType: 'Prescription',
      entityId: prescription.id,
      summary: `${isFinalized ? 'Finalized' : 'Created draft'} prescription ${prescription.prescriptionCode} for ${prescription.patient.fullName}`,
    });

    broadcastEvent('prescription:updated', { prescriptionId: prescription.id });

    res.status(201).json({ prescription });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireRoles('DOCTOR'), async (req, res, next) => {
  try {
    const existing = await prisma.prescription.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) {
      res.status(404).json({ error: 'Prescription not found.' });
      return;
    }
    if (existing.doctorId !== req.user!.doctorId) {
      res.status(403).json({ error: 'You can only edit your own prescriptions.' });
      return;
    }
    if (existing.status === 'FINALIZED') {
      res.status(400).json({ error: 'Finalized prescriptions cannot be modified.' });
      return;
    }

    const data = prescriptionSchema.partial().parse(req.body);
    const isFinalized = data.status === 'FINALIZED';

    const updated = await prisma.$transaction(async (tx) => {
      if (data.medicines) {
        await tx.prescriptionMedicine.deleteMany({ where: { prescriptionId: existing.id } });
      }

      return tx.prescription.update({
        where: { id: existing.id },
        data: {
          diagnosis: data.diagnosis,
          dietaryRecommendations: data.dietaryRecommendations,
          lifestyleInstructions: data.lifestyleInstructions,
          followUpDate:
            data.followUpDate === undefined
              ? undefined
              : data.followUpDate
                ? new Date(data.followUpDate)
                : null,
          doctorNotes: data.doctorNotes,
          status: data.status,
          finalizedAt: isFinalized ? new Date() : undefined,
          ...(data.medicines
            ? {
                medicines: {
                  create: data.medicines.map((m, idx) => ({
                    medicineId: m.medicineId || null,
                    medicineName: m.medicineName,
                    ayurvedicFormulation: m.ayurvedicFormulation || null,
                    dosage: m.dosage,
                    frequency: m.frequency,
                    duration: m.duration,
                    route: m.route || 'Oral',
                    instructions: m.instructions || null,
                    sortOrder: idx,
                  })),
                },
              }
            : {}),
        },
        include: {
          patient: { select: { id: true, patientCode: true, fullName: true } },
          doctor: { select: { id: true, fullName: true, qualification: true } },
          medicines: { orderBy: { sortOrder: 'asc' } },
        },
      });
    });

    await logAudit({
      req,
      action: isFinalized ? 'PRESCRIPTION_FINALIZED' : 'PRESCRIPTION_UPDATED',
      entityType: 'Prescription',
      entityId: updated.id,
      summary: `Updated prescription ${updated.prescriptionCode}`,
    });

    broadcastEvent('prescription:updated', { prescriptionId: updated.id });

    res.json({ prescription: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/finalize', requireRoles('DOCTOR'), async (req, res, next) => {
  try {
    const existing = await prisma.prescription.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) {
      res.status(404).json({ error: 'Prescription not found.' });
      return;
    }
    if (existing.doctorId !== req.user!.doctorId) {
      res.status(403).json({ error: 'Only the authoring doctor can finalize this prescription.' });
      return;
    }

    const updated = await prisma.prescription.update({
      where: { id: existing.id },
      data: { status: 'FINALIZED', finalizedAt: new Date() },
      include: { medicines: { orderBy: { sortOrder: 'asc' } } },
    });

    await logAudit({
      req,
      action: 'PRESCRIPTION_FINALIZED',
      entityType: 'Prescription',
      entityId: updated.id,
      summary: `Finalized prescription ${updated.prescriptionCode}`,
    });

    broadcastEvent('prescription:updated', { prescriptionId: updated.id });

    res.json({ prescription: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
