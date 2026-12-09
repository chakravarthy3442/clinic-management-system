import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

router.get('/admin', requireAuth, requireRoles('ADMIN'), async (_req, res, next) => {
  try {
    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const sevenDaysAgo = startOfDay(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000));

    const [
      totalPatients,
      totalDoctors,
      totalStaff,
      todaysAppointments,
      totalConsultations,
      todaysRevenueAgg,
      monthlyRevenueAgg,
      pendingPaymentsAgg,
      patientsLast6Months,
      appointmentsLast7Days,
      paymentsLast6Months,
      doctorConsultations,
      appointmentStatuses,
      treatmentPlans,
      recentAuditLogs,
      medicines,
    ] = await Promise.all([
      prisma.patient.count(),
      prisma.doctor.count({ where: { isActive: true } }),
      prisma.user.count({ where: { isActive: true } }),
      prisma.appointment.count({
        where: { appointmentDate: { gte: todayStart, lte: todayEnd } },
      }),
      prisma.consultation.count(),
      prisma.payment.aggregate({
        where: { paymentDate: { gte: todayStart, lte: todayEnd } },
        _sum: { amount: true },
      }),
      prisma.payment.aggregate({
        where: { paymentDate: { gte: monthStart } },
        _sum: { amount: true },
      }),
      prisma.invoice.aggregate({
        where: { status: { in: ['UNPAID', 'PARTIAL'] } },
        _sum: { balanceAmount: true },
      }),
      prisma.patient.findMany({
        where: { registrationDate: { gte: sixMonthsAgo } },
        select: { registrationDate: true },
      }),
      prisma.appointment.findMany({
        where: { appointmentDate: { gte: sevenDaysAgo, lte: todayEnd } },
        select: { appointmentDate: true, status: true },
      }),
      prisma.payment.findMany({
        where: { paymentDate: { gte: sixMonthsAgo } },
        select: { paymentDate: true, amount: true },
      }),
      prisma.doctor.findMany({
        select: {
          id: true,
          fullName: true,
          _count: { select: { consultations: true, appointments: true } },
        },
      }),
      prisma.appointment.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      prisma.treatmentPlan.groupBy({
        by: ['treatmentName'],
        _count: { _all: true },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      prisma.medicine.findMany({
        where: { isActive: true },
        include: { batches: true },
      }),
    ]);

    const monthLabels: string[] = [];
    const monthBuckets: Record<string, { patients: number; revenue: number }> = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      monthLabels.push(key);
      monthBuckets[key] = { patients: 0, revenue: 0 };
      void label;
    }

    for (const p of patientsLast6Months) {
      const d = p.registrationDate;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthBuckets[key]) monthBuckets[key].patients += 1;
    }

    for (const pay of paymentsLast6Months) {
      const d = pay.paymentDate;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthBuckets[key]) monthBuckets[key].revenue += pay.amount;
    }

    const monthlyPatientRegistrations = monthLabels.map((key) => {
      const [y, m] = key.split('-').map(Number);
      const label = new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short' });
      return { month: label, count: monthBuckets[key].patients };
    });

    const monthlyRevenueChart = monthLabels.map((key) => {
      const [y, m] = key.split('-').map(Number);
      const label = new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short' });
      return { month: label, revenue: Math.round(monthBuckets[key].revenue) };
    });

    const dayBuckets: Record<string, { total: number; completed: number }> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dayBuckets[key] = { total: 0, completed: 0 };
    }
    for (const apt of appointmentsLast7Days) {
      const key = apt.appointmentDate.toISOString().slice(0, 10);
      if (dayBuckets[key]) {
        dayBuckets[key].total += 1;
        if (apt.status === 'COMPLETED') dayBuckets[key].completed += 1;
      }
    }

    const dailyAppointmentStats = Object.entries(dayBuckets).map(([dateKey, vals]) => ({
      date: new Date(dateKey).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
      appointments: vals.total,
      completed: vals.completed,
    }));

    const lowStockAlerts = medicines
      .map((m) => {
        const totalStock = m.batches.reduce((s, b) => s + b.availableQuantity, 0);
        return {
          id: m.id,
          name: m.name,
          availableQuantity: totalStock,
          reorderLevel: m.reorderLevel,
        };
      })
      .filter((m) => m.availableQuantity <= m.reorderLevel);

    res.json({
      cards: {
        totalPatients,
        totalDoctors,
        totalStaff,
        todaysAppointments,
        totalConsultations,
        todaysRevenue: todaysRevenueAgg._sum.amount ?? 0,
        monthlyRevenue: monthlyRevenueAgg._sum.amount ?? 0,
        pendingPayments: pendingPaymentsAgg._sum.balanceAmount ?? 0,
      },
      charts: {
        monthlyPatientRegistrations,
        dailyAppointmentStats,
        monthlyRevenue: monthlyRevenueChart,
        doctorWiseConsultations: doctorConsultations.map((d) => ({
          doctor: d.fullName,
          consultations: d._count.consultations,
          appointments: d._count.appointments,
        })),
        appointmentStatusDistribution: appointmentStatuses.map((s) => ({
          status: s.status,
          count: s._count._all,
        })),
        treatmentStatistics: treatmentPlans.map((t) => ({
          treatment: t.treatmentName,
          count: t._count._all,
        })),
      },
      recentAuditLogs,
      lowStockAlerts,
    });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/receptionist',
  requireAuth,
  requireRoles('RECEPTIONIST', 'ADMIN'),
  async (_req, res, next) => {
    try {
      const now = new Date();
      const todayStart = startOfDay(now);
      const todayEnd = endOfDay(now);

      const [
        todaysAppointmentsList,
        newPatientsToday,
        pendingInvoicesAgg,
        todaysCollectionAgg,
        recentPatients,
        upcomingAppointments,
        recentPayments,
      ] = await Promise.all([
        prisma.appointment.findMany({
          where: { appointmentDate: { gte: todayStart, lte: todayEnd } },
          include: {
            patient: {
              select: { id: true, patientCode: true, fullName: true, phone: true, age: true, gender: true },
            },
            doctor: { select: { id: true, fullName: true, specialization: true, consultationFee: true } },
          },
          orderBy: [{ tokenNumber: 'asc' }, { timeSlot: 'asc' }],
        }),
        prisma.patient.count({
          where: { registrationDate: { gte: todayStart, lte: todayEnd } },
        }),
        prisma.invoice.aggregate({
          where: { status: { in: ['UNPAID', 'PARTIAL'] } },
          _sum: { balanceAmount: true },
        }),
        prisma.payment.aggregate({
          where: { paymentDate: { gte: todayStart, lte: todayEnd } },
          _sum: { amount: true },
        }),
        prisma.patient.findMany({
          orderBy: { createdAt: 'desc' },
          take: 6,
          select: {
            id: true,
            patientCode: true,
            fullName: true,
            age: true,
            gender: true,
            phone: true,
            registrationDate: true,
          },
        }),
        prisma.appointment.findMany({
          where: {
            appointmentDate: { gt: todayEnd },
            status: { in: ['SCHEDULED', 'CONFIRMED'] },
          },
          include: {
            patient: { select: { id: true, patientCode: true, fullName: true, phone: true } },
            doctor: { select: { id: true, fullName: true } },
          },
          orderBy: [{ appointmentDate: 'asc' }, { timeSlot: 'asc' }],
          take: 8,
        }),
        prisma.payment.findMany({
          orderBy: { paymentDate: 'desc' },
          take: 6,
          include: {
            patient: { select: { patientCode: true, fullName: true } },
            invoice: { select: { invoiceNumber: true } },
          },
        }),
      ]);

      const waitingStatuses = new Set(['CHECKED_IN', 'WAITING']);
      const checkedInStatuses = new Set(['CHECKED_IN', 'WAITING', 'WITH_DOCTOR']);
      const waitingPatients = todaysAppointmentsList.filter((a) => waitingStatuses.has(a.status));
      const checkedInCount = todaysAppointmentsList.filter((a) =>
        checkedInStatuses.has(a.status)
      ).length;
      const completedCount = todaysAppointmentsList.filter((a) => a.status === 'COMPLETED').length;

      res.json({
        cards: {
          todaysAppointments: todaysAppointmentsList.length,
          newPatientsToday,
          waitingPatients: waitingPatients.length,
          checkedInPatients: checkedInCount,
          completedAppointments: completedCount,
          pendingPayments: pendingInvoicesAgg._sum.balanceAmount ?? 0,
          todaysCollection: todaysCollectionAgg._sum.amount ?? 0,
        },
        todaysAppointments: todaysAppointmentsList,
        waitingQueue: waitingPatients,
        recentPatients,
        upcomingAppointments,
        recentPayments,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/doctor',
  requireAuth,
  requireRoles('DOCTOR', 'ADMIN'),
  async (req, res, next) => {
    try {
      const doctorId =
        req.user!.roleName === 'DOCTOR'
          ? req.user!.doctorId
          : (req.query.doctorId as string | undefined) || null;

      if (req.user!.roleName === 'DOCTOR' && !doctorId) {
        res.status(404).json({ error: 'Doctor profile not linked to your account.' });
        return;
      }

      const now = new Date();
      const todayStart = startOfDay(now);
      const todayEnd = endOfDay(now);
      const doctorFilter = doctorId ? { doctorId } : {};

      const [
        todaysAppointments,
        completedConsultations,
        upcomingAppointments,
        pendingFollowUps,
        recentConsultations,
        recentPrescriptions,
        distinctPatients,
      ] = await Promise.all([
        prisma.appointment.findMany({
          where: {
            ...doctorFilter,
            appointmentDate: { gte: todayStart, lte: todayEnd },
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
                knownAllergies: true,
              },
            },
            doctor: { select: { id: true, fullName: true } },
            consultation: { select: { id: true, status: true } },
          },
          orderBy: [{ tokenNumber: 'asc' }, { timeSlot: 'asc' }],
        }),
        prisma.consultation.count({
          where: { ...doctorFilter, status: 'FINALIZED' },
        }),
        prisma.appointment.findMany({
          where: {
            ...doctorFilter,
            appointmentDate: { gt: todayEnd },
            status: { in: ['SCHEDULED', 'CONFIRMED'] },
          },
          include: {
            patient: { select: { id: true, patientCode: true, fullName: true, age: true, gender: true } },
          },
          orderBy: [{ appointmentDate: 'asc' }, { timeSlot: 'asc' }],
          take: 8,
        }),
        prisma.consultation.findMany({
          where: {
            ...doctorFilter,
            followUpDate: { not: null },
            followUpCompleted: false,
          },
          include: {
            patient: { select: { id: true, patientCode: true, fullName: true, phone: true } },
          },
          orderBy: { followUpDate: 'asc' },
          take: 10,
        }),
        prisma.consultation.findMany({
          where: doctorFilter,
          include: {
            patient: { select: { id: true, patientCode: true, fullName: true, age: true, gender: true } },
          },
          orderBy: { consultationDate: 'desc' },
          take: 6,
        }),
        prisma.prescription.findMany({
          where: doctorFilter,
          include: {
            patient: { select: { id: true, patientCode: true, fullName: true } },
            medicines: true,
          },
          orderBy: { prescriptionDate: 'desc' },
          take: 6,
        }),
        prisma.consultation.findMany({
          where: doctorFilter,
          distinct: ['patientId'],
          select: { patientId: true },
        }),
      ]);

      const waitingQueue = todaysAppointments.filter((a) =>
        ['CHECKED_IN', 'WAITING'].includes(a.status)
      );
      const checkedInCount = todaysAppointments.filter((a) =>
        ['CHECKED_IN', 'WAITING', 'WITH_DOCTOR'].includes(a.status)
      ).length;

      res.json({
        cards: {
          todaysAppointments: todaysAppointments.length,
          waitingPatients: waitingQueue.length,
          checkedInPatients: checkedInCount,
          completedConsultations,
          upcomingAppointments: upcomingAppointments.length,
          pendingFollowUps: pendingFollowUps.length,
          totalPatientsTreated: distinctPatients.length,
        },
        todaysAppointments,
        waitingQueue,
        upcomingAppointments,
        pendingFollowUps,
        recentConsultations,
        recentPrescriptions,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
