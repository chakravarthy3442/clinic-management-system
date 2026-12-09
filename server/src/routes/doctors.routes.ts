import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { logAudit } from '../lib/audit.js';
import { generateSequentialCode } from '../lib/codes.js';
import { createNotification } from '../lib/notifications.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

function toMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function fromMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

router.get('/', async (req, res, next) => {
  try {
    const activeOnly = req.query.active === 'true';
    const doctors = await prisma.doctor.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      include: {
        user: { select: { id: true, username: true, email: true, isActive: true } },
        _count: { select: { appointments: true, consultations: true } },
      },
      orderBy: { doctorCode: 'asc' },
    });
    res.json({ doctors });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const doctor = await prisma.doctor.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, username: true, email: true, isActive: true } },
        slots: true,
        _count: { select: { appointments: true, consultations: true, prescriptions: true } },
      },
    });
    if (!doctor) {
      res.status(404).json({ error: 'Doctor not found.' });
      return;
    }
    res.json({ doctor });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/available-slots', async (req, res, next) => {
  try {
    const dateStr = req.query.date as string | undefined;
    if (!dateStr) {
      res.status(400).json({ error: 'Query parameter date (YYYY-MM-DD) is required.' });
      return;
    }

    const doctor = await prisma.doctor.findUnique({
      where: { id: req.params.id },
      include: { slots: true },
    });

    if (!doctor || !doctor.isActive) {
      res.status(404).json({ error: 'Active doctor not found.' });
      return;
    }

    const dateObj = new Date(`${dateStr}T00:00:00.000Z`);
    const dayCode = DAY_CODES[dateObj.getUTCDay()];
    if (!doctor.workingDays.includes(dayCode)) {
      res.json({ date: dateStr, slots: [], message: `Doctor does not work on ${dayCode}.` });
      return;
    }

    const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
    const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);

    const existingBookings = await prisma.appointment.findMany({
      where: {
        doctorId: doctor.id,
        appointmentDate: { gte: dayStart, lte: dayEnd },
        status: { notIn: ['CANCELLED', 'NO_SHOW'] },
      },
      select: { timeSlot: true, id: true },
    });

    const bookedTimes = new Set(existingBookings.map((b) => b.timeSlot));
    const blockedTimes = new Set(
      doctor.slots
        .filter((s) => !s.isAvailable && (!s.slotDate || s.slotDate.toISOString().slice(0, 10) === dateStr))
        .map((s) => s.startTime)
    );

    const startMin = toMinutes(doctor.workingHoursStart);
    const endMin = toMinutes(doctor.workingHoursEnd);
    const breakStart = doctor.breakStart ? toMinutes(doctor.breakStart) : null;
    const breakEnd = doctor.breakEnd ? toMinutes(doctor.breakEnd) : null;
    const duration = doctor.appointmentDuration || 20;

    const slots: Array<{ time: string; available: boolean; reason?: string }> = [];
    for (let m = startMin; m + duration <= endMin; m += duration) {
      const timeStr = fromMinutes(m);
      if (breakStart !== null && breakEnd !== null && m >= breakStart && m < breakEnd) {
        continue;
      }
      const isBooked = bookedTimes.has(timeStr);
      const isBlocked = blockedTimes.has(timeStr);
      slots.push({
        time: timeStr,
        available: !isBooked && !isBlocked,
        reason: isBooked ? 'Booked' : isBlocked ? 'Unavailable' : undefined,
      });
    }

    res.json({ date: dateStr, doctorId: doctor.id, slots });
  } catch (err) {
    next(err);
  }
});

const createDoctorSchema = z.object({
  username: z.string().trim().min(3),
  email: z.string().trim().email(),
  password: z.string().min(8),
  fullName: z.string().trim().min(2),
  qualification: z.string().trim().min(2),
  specialization: z.string().trim().min(2),
  experienceYears: z.coerce.number().int().min(0).default(0),
  registrationNumber: z.string().trim().optional(),
  phone: z.string().trim().min(6),
  address: z.string().trim().optional(),
  consultationFee: z.coerce.number().min(0).default(500),
  workingDays: z.array(z.string()).default(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']),
  workingHoursStart: z.string().default('09:00'),
  workingHoursEnd: z.string().default('18:00'),
  breakStart: z.string().optional().default('13:00'),
  breakEnd: z.string().optional().default('14:00'),
  appointmentDuration: z.coerce.number().int().min(10).max(120).default(20),
});

router.post('/', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const data = createDoctorSchema.parse(req.body);
    const doctorRole = await prisma.role.findUnique({ where: { name: 'DOCTOR' } });
    if (!doctorRole) {
      res.status(500).json({ error: 'DOCTOR role not seeded.' });
      return;
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const doctorCode = await generateSequentialCode('SPC-D-', 3, async (p) => {
      const last = await prisma.doctor.findFirst({
        where: { doctorCode: { startsWith: p } },
        orderBy: { doctorCode: 'desc' },
        select: { doctorCode: true },
      });
      return last?.doctorCode ?? null;
    });
    const staffCode = await generateSequentialCode('SPC-STF-', 3, async (p) => {
      const last = await prisma.staffProfile.findFirst({
        where: { staffCode: { startsWith: p } },
        orderBy: { staffCode: 'desc' },
        select: { staffCode: true },
      });
      return last?.staffCode ?? null;
    });

    const doctor = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: data.username,
          email: data.email.toLowerCase(),
          passwordHash,
          fullName: data.fullName,
          phone: data.phone,
          roleId: doctorRole.id,
        },
      });

      await tx.staffProfile.create({
        data: {
          staffCode,
          userId: user.id,
          department: 'Ayurveda Consultation',
          designation: data.specialization,
          qualification: data.qualification,
          experienceYears: data.experienceYears,
          phone: data.phone,
          address: data.address,
        },
      });

      return tx.doctor.create({
        data: {
          doctorCode,
          userId: user.id,
          fullName: data.fullName,
          qualification: data.qualification,
          specialization: data.specialization,
          experienceYears: data.experienceYears,
          registrationNumber: data.registrationNumber,
          phone: data.phone,
          email: data.email.toLowerCase(),
          address: data.address,
          consultationFee: data.consultationFee,
          workingDays: data.workingDays,
          workingHoursStart: data.workingHoursStart,
          workingHoursEnd: data.workingHoursEnd,
          breakStart: data.breakStart,
          breakEnd: data.breakEnd,
          appointmentDuration: data.appointmentDuration,
        },
        include: { user: { select: { id: true, username: true, email: true, isActive: true } } },
      });
    });

    await logAudit({
      req,
      action: 'DOCTOR_CREATED',
      entityType: 'Doctor',
      entityId: doctor.id,
      summary: `Created doctor profile ${doctor.fullName} (${doctor.doctorCode})`,
    });

    res.status(201).json({ doctor });
  } catch (err) {
    next(err);
  }
});

const updateDoctorSchema = z.object({
  fullName: z.string().trim().min(2).optional(),
  qualification: z.string().trim().optional(),
  specialization: z.string().trim().optional(),
  experienceYears: z.coerce.number().int().min(0).optional(),
  registrationNumber: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  consultationFee: z.coerce.number().min(0).optional(),
  workingDays: z.array(z.string()).optional(),
  workingHoursStart: z.string().optional(),
  workingHoursEnd: z.string().optional(),
  breakStart: z.string().optional().nullable(),
  breakEnd: z.string().optional().nullable(),
  appointmentDuration: z.coerce.number().int().min(10).max(120).optional(),
  isActive: z.boolean().optional(),
});

router.patch('/:id', requireRoles('ADMIN', 'DOCTOR'), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    if (req.user!.roleName === 'DOCTOR' && req.user!.doctorId !== id) {
      res.status(403).json({ error: 'You can only update your own schedule.' });
      return;
    }

    const data = updateDoctorSchema.parse(req.body);
    if (req.user!.roleName === 'DOCTOR' && data.isActive !== undefined) {
      res.status(403).json({ error: 'Only administrators can activate or deactivate doctors.' });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const doc = await tx.doctor.update({
        where: { id },
        data,
        include: { user: { select: { id: true, username: true, email: true, isActive: true } } },
      });

      if (data.isActive !== undefined) {
        await tx.user.update({
          where: { id: doc.userId },
          data: { isActive: data.isActive },
        });
        if (!data.isActive) {
          await tx.session.updateMany({
            where: { userId: doc.userId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      }
      return doc;
    });

    if (data.workingDays || data.workingHoursStart || data.workingHoursEnd) {
      await createNotification({
        recipientRole: 'RECEPTIONIST',
        title: 'Doctor Availability Updated',
        message: `${updated.fullName}'s working hours or availability were updated.`,
        category: 'APPOINTMENT',
        referenceType: 'Doctor',
        referenceId: updated.id,
      });
    }

    await logAudit({
      req,
      action: 'DOCTOR_UPDATED',
      entityType: 'Doctor',
      entityId: updated.id,
      summary: `Updated doctor ${updated.fullName} (${updated.doctorCode})`,
    });

    res.json({ doctor: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
