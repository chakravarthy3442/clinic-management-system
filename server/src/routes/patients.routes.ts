import { Router } from 'express';
import { z } from 'zod';
import { logAudit } from '../lib/audit.js';
import { generatePatientCode } from '../lib/codes.js';
import { createNotification } from '../lib/notifications.js';
import { prisma } from '../lib/prisma.js';
import { broadcastEvent } from '../lib/ws.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const createPatientSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  dateOfBirth: z.string().optional().nullable(),
  age: z.coerce.number().int().min(0).max(130),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  phone: z.string().trim().min(7, 'Valid phone number is required'),
  altPhone: z.string().trim().optional().nullable(),
  email: z.string().trim().email().optional().or(z.literal('')).nullable(),
  address: z.string().trim().min(3, 'Address is required'),
  emergencyContact: z.string().trim().min(5, 'Emergency contact is required'),
  bloodGroup: z.string().trim().optional().nullable(),
  registrationDate: z.string().optional(),
  knownAllergies: z.string().trim().optional().nullable(),
  medicalHistory: z.string().trim().optional().nullable(),
  currentMedications: z.string().trim().optional().nullable(),
  allowDuplicate: z.boolean().optional().default(false),
});

router.get('/check-duplicate', async (req, res, next) => {
  try {
    const phone = (req.query.phone as string | undefined)?.trim();
    const fullName = (req.query.fullName as string | undefined)?.trim();
    if (!phone && !fullName) {
      res.json({ duplicates: [] });
      return;
    }

    const duplicates = await prisma.patient.findMany({
      where: {
        OR: [
          ...(phone ? [{ phone }] : []),
          ...(fullName && phone
            ? [{ fullName: { equals: fullName, mode: 'insensitive' as const }, phone }]
            : []),
        ],
      },
      select: {
        id: true,
        patientCode: true,
        fullName: true,
        phone: true,
        age: true,
        gender: true,
        registrationDate: true,
      },
      take: 5,
    });

    res.json({ duplicates });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const search = (req.query.search as string | undefined)?.trim();
    const dateFrom = req.query.dateFrom as string | undefined;
    const dateTo = req.query.dateTo as string | undefined;
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '20', 10)));
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (search) {
      where.OR = [
        { patientCode: { contains: search, mode: 'insensitive' } },
        { fullName: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (dateFrom || dateTo) {
      where.registrationDate = {
        ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
        ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
      };
    }

    // Doctors see all patients they treated or general patient directory for appointment lookup
    const [total, patients] = await Promise.all([
      prisma.patient.count({ where }),
      prisma.patient.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          patientCode: true,
          fullName: true,
          dateOfBirth: true,
          age: true,
          gender: true,
          phone: true,
          altPhone: true,
          email: true,
          address: true,
          emergencyContact: true,
          bloodGroup: true,
          registrationDate: true,
          createdAt: true,
        },
      }),
    ]);

    res.json({
      patients,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const isReceptionist = req.user!.roleName === 'RECEPTIONIST';

    const patient = await prisma.patient.findUnique({
      where: { id: req.params.id },
      include: {
        appointments: {
          include: { doctor: { select: { id: true, fullName: true, specialization: true } } },
          orderBy: { appointmentDate: 'desc' },
          take: 25,
        },
        treatmentPlans: {
          include: {
            doctor: { select: { id: true, fullName: true } },
            sessions: { orderBy: { sessionNumber: 'asc' } },
          },
          orderBy: { createdAt: 'desc' },
        },
        invoices: isReceptionist || req.user!.roleName === 'ADMIN'
          ? {
              include: { payments: true },
              orderBy: { invoiceDate: 'desc' },
              take: 20,
            }
          : false,
        consultations: isReceptionist
          ? false
          : {
              where:
                req.user!.roleName === 'DOCTOR' && req.user!.doctorId
                  ? { doctorId: req.user!.doctorId }
                  : undefined,
              include: {
                doctor: { select: { id: true, fullName: true, qualification: true } },
                notes:
                  req.user!.roleName === 'DOCTOR' && req.user!.doctorId
                    ? { where: { authorDoctorId: req.user!.doctorId } }
                    : true,
              },
              orderBy: { consultationDate: 'desc' },
            },
        prescriptions: isReceptionist
          ? {
              where: { status: 'FINALIZED' },
              include: {
                doctor: { select: { id: true, fullName: true } },
                medicines: true,
              },
              orderBy: { prescriptionDate: 'desc' },
            }
          : {
              include: {
                doctor: { select: { id: true, fullName: true, qualification: true } },
                medicines: { orderBy: { sortOrder: 'asc' } },
              },
              orderBy: { prescriptionDate: 'desc' },
            },
      },
    });

    if (!patient) {
      res.status(404).json({ error: 'Patient not found.' });
      return;
    }

    // Receptionists do not receive restricted clinical history fields
    if (isReceptionist) {
      const { knownAllergies: _a, medicalHistory: _m, currentMedications: _c, ...safePatient } =
        patient;
      res.json({ patient: safePatient });
      return;
    }

    res.json({ patient });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRoles('RECEPTIONIST', 'ADMIN'), async (req, res, next) => {
  try {
    const data = createPatientSchema.parse(req.body);

    if (!data.allowDuplicate) {
      const duplicate = await prisma.patient.findFirst({
        where: {
          phone: data.phone,
          fullName: { equals: data.fullName, mode: 'insensitive' },
        },
        select: { id: true, patientCode: true, fullName: true, phone: true },
      });

      if (duplicate) {
        res.status(409).json({
          error: `A patient with the same name and phone already exists (${duplicate.patientCode}).`,
          duplicate,
        });
        return;
      }
    }

    const patientCode = await generatePatientCode();
    const patient = await prisma.patient.create({
      data: {
        patientCode,
        fullName: data.fullName,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
        age: data.age,
        gender: data.gender,
        phone: data.phone,
        altPhone: data.altPhone || null,
        email: data.email || null,
        address: data.address,
        emergencyContact: data.emergencyContact,
        bloodGroup: data.bloodGroup || null,
        registrationDate: data.registrationDate ? new Date(data.registrationDate) : new Date(),
        knownAllergies: data.knownAllergies || null,
        medicalHistory: data.medicalHistory || null,
        currentMedications: data.currentMedications || null,
        registeredById: req.user!.id,
      },
    });

    await logAudit({
      req,
      action: 'PATIENT_CREATED',
      entityType: 'Patient',
      entityId: patient.id,
      summary: `Registered patient ${patient.fullName} (${patient.patientCode})`,
    });

    await createNotification({
      recipientRole: 'ADMIN',
      title: 'New Patient Registered',
      message: `${patient.fullName} (${patient.patientCode}) was registered by ${req.user!.fullName}.`,
      category: 'SYSTEM',
      referenceType: 'Patient',
      referenceId: patient.id,
    });

    broadcastEvent('patient:created', { patientId: patient.id, patientCode: patient.patientCode });

    res.status(201).json({ patient });
  } catch (err) {
    next(err);
  }
});

const updatePatientSchema = z.object({
  fullName: z.string().trim().min(2).optional(),
  dateOfBirth: z.string().optional().nullable(),
  age: z.coerce.number().int().min(0).max(130).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  phone: z.string().trim().min(7).optional(),
  altPhone: z.string().trim().optional().nullable(),
  email: z.string().trim().email().optional().or(z.literal('')).nullable(),
  address: z.string().trim().min(3).optional(),
  emergencyContact: z.string().trim().min(5).optional(),
  bloodGroup: z.string().trim().optional().nullable(),
  knownAllergies: z.string().trim().optional().nullable(),
  medicalHistory: z.string().trim().optional().nullable(),
  currentMedications: z.string().trim().optional().nullable(),
});

router.patch('/:id', requireRoles('RECEPTIONIST', 'ADMIN', 'DOCTOR'), async (req, res, next) => {
  try {
    const data = updatePatientSchema.parse(req.body);

    if (
      req.user!.roleName === 'RECEPTIONIST' &&
      (data.knownAllergies !== undefined ||
        data.medicalHistory !== undefined ||
        data.currentMedications !== undefined)
    ) {
      res.status(403).json({
        error: 'Receptionists cannot modify clinical allergies, medical history, or medications.',
      });
      return;
    }

    const updated = await prisma.patient.update({
      where: { id: String(req.params.id) },
      data: {
        ...data,
        dateOfBirth:
          data.dateOfBirth === undefined
            ? undefined
            : data.dateOfBirth
              ? new Date(data.dateOfBirth)
              : null,
        email: data.email === '' ? null : data.email,
      },
    });

    await logAudit({
      req,
      action: 'PATIENT_UPDATED',
      entityType: 'Patient',
      entityId: updated.id,
      summary: `Updated patient record ${updated.fullName} (${updated.patientCode})`,
    });

    broadcastEvent('patient:updated', { patientId: updated.id });

    res.json({ patient: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
