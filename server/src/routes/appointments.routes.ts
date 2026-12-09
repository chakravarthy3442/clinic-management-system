import { Router } from 'express';
import { z } from 'zod';
import { logAudit } from '../lib/audit.js';
import { generateAppointmentCode } from '../lib/codes.js';
import { createNotification } from '../lib/notifications.js';
import { prisma } from '../lib/prisma.js';
import { broadcastEvent } from '../lib/ws.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

function buildSlotKey(doctorId: string, dateStr: string, timeSlot: string): string {
  return `${doctorId}_${dateStr}_${timeSlot}`;
}

async function getNextDailyToken(dateStr: string): Promise<number> {
  const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
  const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);
  const agg = await prisma.appointment.aggregate({
    where: {
      appointmentDate: { gte: dayStart, lte: dayEnd },
      tokenNumber: { not: null },
    },
    _max: { tokenNumber: true },
  });
  return (agg._max.tokenNumber ?? 0) + 1;
}

router.get('/', async (req, res, next) => {
  try {
    const dateStr = req.query.date as string | undefined;
    const dateFrom = req.query.dateFrom as string | undefined;
    const dateTo = req.query.dateTo as string | undefined;
    const doctorIdQuery = req.query.doctorId as string | undefined;
    const patientId = req.query.patientId as string | undefined;
    const status = req.query.status as string | undefined;

    const doctorId =
      req.user!.roleName === 'DOCTOR' ? req.user!.doctorId || '__none__' : doctorIdQuery;

    const where: Record<string, unknown> = {};
    if (doctorId) where.doctorId = doctorId;
    if (patientId) where.patientId = patientId;
    if (status) where.status = status;

    if (dateStr) {
      where.appointmentDate = {
        gte: new Date(`${dateStr}T00:00:00.000Z`),
        lte: new Date(`${dateStr}T23:59:59.999Z`),
      };
    } else if (dateFrom || dateTo) {
      where.appointmentDate = {
        ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
        ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
      };
    }

    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        patient: {
          select: {
            id: true,
            patientCode: true,
            fullName: true,
            age: true,
            gender: true,
            phone: true,
          },
        },
        doctor: {
          select: {
            id: true,
            doctorCode: true,
            fullName: true,
            specialization: true,
            consultationFee: true,
          },
        },
        consultation: { select: { id: true, status: true } },
      },
      orderBy: [{ appointmentDate: 'asc' }, { timeSlot: 'asc' }],
    });

    res.json({ appointments });
  } catch (err) {
    next(err);
  }
});

router.get('/queue/today', async (req, res, next) => {
  try {
    const todayStr = new Date().toISOString().slice(0, 10);
    const dayStart = new Date(`${todayStr}T00:00:00.000Z`);
    const dayEnd = new Date(`${todayStr}T23:59:59.999Z`);
    const doctorIdQuery = req.query.doctorId as string | undefined;

    const doctorId =
      req.user!.roleName === 'DOCTOR' ? req.user!.doctorId || '__none__' : doctorIdQuery;

    const queue = await prisma.appointment.findMany({
      where: {
        appointmentDate: { gte: dayStart, lte: dayEnd },
        ...(doctorId ? { doctorId } : {}),
        ...(req.user!.roleName === 'DOCTOR'
          ? { status: { in: ['CHECKED_IN', 'WAITING', 'WITH_DOCTOR', 'CONFIRMED', 'SCHEDULED', 'COMPLETED'] } }
          : {}),
      },
      include: {
        patient: {
          select: {
            id: true,
            patientCode: true,
            fullName: true,
            age: true,
            gender: true,
            phone: true,
          },
        },
        doctor: {
          select: { id: true, fullName: true, specialization: true, consultationFee: true },
        },
        consultation: { select: { id: true, status: true } },
      },
      orderBy: [{ tokenNumber: 'asc' }, { timeSlot: 'asc' }],
    });

    res.json({ queue });
  } catch (err) {
    next(err);
  }
});

const createAppointmentSchema = z.object({
  patientId: z.string().min(1),
  doctorId: z.string().min(1),
  appointmentDate: z.string().min(10),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/, 'Time slot must be HH:MM'),
  appointmentType: z
    .enum(['NEW_CONSULTATION', 'FOLLOW_UP', 'PANCHAKARMA', 'GENERAL'])
    .default('GENERAL'),
  reasonForVisit: z.string().trim().min(2),
  notes: z.string().trim().optional().nullable(),
  status: z.enum(['SCHEDULED', 'CONFIRMED']).optional().default('CONFIRMED'),
});

router.post('/', requireRoles('RECEPTIONIST', 'ADMIN', 'DOCTOR'), async (req, res, next) => {
  try {
    const data = createAppointmentSchema.parse(req.body);
    const dateStr = data.appointmentDate.slice(0, 10);

    const [patient, doctor] = await Promise.all([
      prisma.patient.findUnique({ where: { id: data.patientId } }),
      prisma.doctor.findUnique({ where: { id: data.doctorId } }),
    ]);

    if (!patient) {
      res.status(404).json({ error: 'Selected patient not found.' });
      return;
    }
    if (!doctor || !doctor.isActive) {
      res.status(404).json({ error: 'Selected doctor is not active or not found.' });
      return;
    }

    const activeSlotKey = buildSlotKey(doctor.id, dateStr, data.timeSlot);

    const existingConflict = await prisma.appointment.findUnique({
      where: { activeSlotKey },
    });
    if (existingConflict) {
      res.status(409).json({
        error: `Double-booking prevented: Dr. ${doctor.fullName} already has an active appointment at ${data.timeSlot} on ${dateStr}.`,
      });
      return;
    }

    const appointmentCode = await generateAppointmentCode();
    const tokenNumber = await getNextDailyToken(dateStr);

    const appointment = await prisma.appointment.create({
      data: {
        appointmentCode,
        tokenNumber,
        patientId: patient.id,
        doctorId: doctor.id,
        appointmentDate: new Date(`${dateStr}T00:00:00.000Z`),
        timeSlot: data.timeSlot,
        durationMinutes: doctor.appointmentDuration,
        appointmentType: data.appointmentType,
        reasonForVisit: data.reasonForVisit,
        notes: data.notes || null,
        status: data.status,
        activeSlotKey,
        createdById: req.user!.id,
      },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true, phone: true } },
        doctor: { select: { id: true, userId: true, fullName: true } },
      },
    });

    await logAudit({
      req,
      action: 'APPOINTMENT_BOOKED',
      entityType: 'Appointment',
      entityId: appointment.id,
      summary: `Booked ${appointment.appointmentCode} for ${patient.fullName} with ${doctor.fullName} on ${dateStr} ${data.timeSlot}`,
    });

    await Promise.all([
      createNotification({
        recipientUserId: doctor.userId,
        title: 'New Appointment Assigned',
        message: `${patient.fullName} (${patient.patientCode}) booked on ${dateStr} at ${data.timeSlot}.`,
        category: 'APPOINTMENT',
        referenceType: 'Appointment',
        referenceId: appointment.id,
      }),
      createNotification({
        recipientRole: 'RECEPTIONIST',
        title: 'Appointment Confirmed',
        message: `${appointment.appointmentCode} for ${patient.fullName} with ${doctor.fullName} at ${data.timeSlot}.`,
        category: 'APPOINTMENT',
        referenceType: 'Appointment',
        referenceId: appointment.id,
      }),
    ]);

    broadcastEvent('appointment:updated', {
      appointmentId: appointment.id,
      doctorId: doctor.id,
    });

    res.status(201).json({ appointment });
  } catch (err) {
    next(err);
  }
});

const updateAppointmentSchema = z.object({
  doctorId: z.string().optional(),
  appointmentDate: z.string().optional(),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  appointmentType: z
    .enum(['NEW_CONSULTATION', 'FOLLOW_UP', 'PANCHAKARMA', 'GENERAL'])
    .optional(),
  reasonForVisit: z.string().trim().min(2).optional(),
  notes: z.string().trim().optional().nullable(),
});

router.patch('/:id', requireRoles('RECEPTIONIST', 'ADMIN', 'DOCTOR'), async (req, res, next) => {
  try {
    const data = updateAppointmentSchema.parse(req.body);
    const existing = await prisma.appointment.findUnique({
      where: { id: String(req.params.id) },
      include: { patient: true, doctor: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }

    const nextDoctorId = data.doctorId ?? existing.doctorId;
    const nextDateStr = data.appointmentDate
      ? data.appointmentDate.slice(0, 10)
      : existing.appointmentDate.toISOString().slice(0, 10);
    const nextTimeSlot = data.timeSlot ?? existing.timeSlot;

    const isCancelledOrNoShow = ['CANCELLED', 'NO_SHOW'].includes(existing.status);
    const nextActiveSlotKey = isCancelledOrNoShow
      ? null
      : buildSlotKey(nextDoctorId, nextDateStr, nextTimeSlot);

    if (nextActiveSlotKey && nextActiveSlotKey !== existing.activeSlotKey) {
      const conflict = await prisma.appointment.findUnique({
        where: { activeSlotKey: nextActiveSlotKey },
      });
      if (conflict && conflict.id !== existing.id) {
        res.status(409).json({
          error: `Selected slot (${nextDateStr} ${nextTimeSlot}) is already booked for this doctor.`,
        });
        return;
      }
    }

    const updated = await prisma.appointment.update({
      where: { id: existing.id },
      data: {
        doctorId: nextDoctorId,
        appointmentDate: new Date(`${nextDateStr}T00:00:00.000Z`),
        timeSlot: nextTimeSlot,
        appointmentType: data.appointmentType,
        reasonForVisit: data.reasonForVisit,
        notes: data.notes,
        activeSlotKey: nextActiveSlotKey,
      },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true } },
        doctor: { select: { id: true, userId: true, fullName: true } },
      },
    });

    await logAudit({
      req,
      action: 'APPOINTMENT_RESCHEDULED',
      entityType: 'Appointment',
      entityId: updated.id,
      summary: `Updated/rescheduled appointment ${updated.appointmentCode} to ${nextDateStr} ${nextTimeSlot}`,
    });

    await Promise.all([
      createNotification({
        recipientUserId: updated.doctor.userId,
        title: 'Appointment Updated',
        message: `${updated.patient.fullName}'s appointment (${updated.appointmentCode}) updated to ${nextDateStr} at ${nextTimeSlot}.`,
        category: 'APPOINTMENT',
        referenceType: 'Appointment',
        referenceId: updated.id,
      }),
      createNotification({
        recipientRole: 'RECEPTIONIST',
        title: 'Appointment Rescheduled',
        message: `${updated.appointmentCode} updated to ${nextDateStr} at ${nextTimeSlot}.`,
        category: 'APPOINTMENT',
        referenceType: 'Appointment',
        referenceId: updated.id,
      }),
    ]);

    broadcastEvent('appointment:updated', { appointmentId: updated.id, doctorId: updated.doctorId });

    res.json({ appointment: updated });
  } catch (err) {
    next(err);
  }
});

const statusSchema = z.object({
  status: z.enum([
    'SCHEDULED',
    'CONFIRMED',
    'CHECKED_IN',
    'WAITING',
    'WITH_DOCTOR',
    'COMPLETED',
    'CANCELLED',
    'NO_SHOW',
  ]),
});

router.patch('/:id/status', requireRoles('RECEPTIONIST', 'ADMIN', 'DOCTOR'), async (req, res, next) => {
  try {
    const { status } = statusSchema.parse(req.body);
    const existing = await prisma.appointment.findUnique({
      where: { id: String(req.params.id) },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true } },
        doctor: { select: { id: true, userId: true, fullName: true } },
      },
    });

    if (!existing) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }

    if (req.user!.roleName === 'DOCTOR' && existing.doctorId !== req.user!.doctorId) {
      res.status(403).json({ error: 'You can only update appointments assigned to you.' });
      return;
    }

    const dateStr = existing.appointmentDate.toISOString().slice(0, 10);
    const tokenNumber =
      existing.tokenNumber ??
      (['CHECKED_IN', 'WAITING', 'WITH_DOCTOR'].includes(status)
        ? await getNextDailyToken(dateStr)
        : null);

    const activeSlotKey = ['CANCELLED', 'NO_SHOW'].includes(status)
      ? null
      : buildSlotKey(existing.doctorId, dateStr, existing.timeSlot);

    const updated = await prisma.appointment.update({
      where: { id: existing.id },
      data: {
        status,
        tokenNumber,
        activeSlotKey,
        checkedInAt:
          status === 'CHECKED_IN' || status === 'WAITING'
            ? existing.checkedInAt ?? new Date()
            : existing.checkedInAt,
        startedAt: status === 'WITH_DOCTOR' ? existing.startedAt ?? new Date() : existing.startedAt,
        completedAt: status === 'COMPLETED' ? new Date() : existing.completedAt,
      },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true, phone: true } },
        doctor: { select: { id: true, userId: true, fullName: true } },
      },
    });

    await logAudit({
      req,
      action: 'APPOINTMENT_STATUS_CHANGED',
      entityType: 'Appointment',
      entityId: updated.id,
      summary: `Appointment ${updated.appointmentCode} status changed from ${existing.status} to ${status}`,
    });

    if (status === 'CHECKED_IN' || status === 'WAITING') {
      await createNotification({
        recipientUserId: updated.doctor.userId,
        title: 'Patient Checked In',
        message: `Token #${updated.tokenNumber ?? '-'} — ${updated.patient.fullName} (${updated.patient.patientCode}) is waiting for consultation.`,
        category: 'QUEUE',
        referenceType: 'Appointment',
        referenceId: updated.id,
      });
    } else if (status === 'CANCELLED') {
      await Promise.all([
        createNotification({
          recipientUserId: updated.doctor.userId,
          title: 'Appointment Cancelled',
          message: `${updated.patient.fullName}'s appointment (${updated.appointmentCode}) was cancelled.`,
          category: 'APPOINTMENT',
          referenceType: 'Appointment',
          referenceId: updated.id,
        }),
        createNotification({
          recipientRole: 'RECEPTIONIST',
          title: 'Appointment Cancelled',
          message: `${updated.appointmentCode} for ${updated.patient.fullName} was cancelled.`,
          category: 'APPOINTMENT',
          referenceType: 'Appointment',
          referenceId: updated.id,
        }),
      ]);
    }

    broadcastEvent('queue:updated', {
      appointmentId: updated.id,
      doctorId: updated.doctorId,
      status: updated.status,
    });

    res.json({ appointment: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
