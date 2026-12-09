import { Router } from 'express';
import { z } from 'zod';
import { logAudit } from '../lib/audit.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();

router.get('/public', async (_req, res, next) => {
  try {
    let settings = await prisma.clinicSettings.findUnique({ where: { id: 1 } });
    if (!settings) {
      settings = await prisma.clinicSettings.create({ data: { id: 1 } });
    }
    res.json({
      clinic: {
        clinicName: settings.clinicName,
        tagline: settings.tagline,
        address: settings.address,
        phone: settings.phone,
        email: settings.email,
        website: settings.website,
        currencyCode: settings.currencyCode,
        currencySymbol: settings.currencySymbol,
        taxRatePercent: settings.taxRatePercent,
        prescriptionHeader: settings.prescriptionHeader,
        prescriptionFooter: settings.prescriptionFooter,
        showClinicLogoOnPrescription: settings.showClinicLogoOnPrescription,
        showSignatureArea: settings.showSignatureArea,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.use(requireAuth);

router.get('/', async (_req, res, next) => {
  try {
    let settings = await prisma.clinicSettings.findUnique({ where: { id: 1 } });
    if (!settings) {
      settings = await prisma.clinicSettings.create({ data: { id: 1 } });
    }
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

const settingsSchema = z.object({
  clinicName: z.string().trim().min(2).optional(),
  tagline: z.string().trim().optional(),
  address: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().trim().email().optional(),
  website: z.string().trim().optional(),
  appointmentDuration: z.coerce.number().int().min(10).max(120).optional(),
  workingDays: z.array(z.string()).optional(),
  workingHoursStart: z.string().optional(),
  workingHoursEnd: z.string().optional(),
  breakStart: z.string().optional(),
  breakEnd: z.string().optional(),
  allowSameDayBooking: z.boolean().optional(),
  maxAdvanceBookingDays: z.coerce.number().int().min(1).max(365).optional(),
  invoicePrefix: z.string().trim().min(2).optional(),
  taxRatePercent: z.coerce.number().min(0).max(50).optional(),
  currencyCode: z.string().trim().optional(),
  currencySymbol: z.string().trim().optional(),
  enabledPaymentMethods: z.array(z.string()).optional(),
  prescriptionHeader: z.string().trim().optional(),
  prescriptionFooter: z.string().trim().optional(),
  showClinicLogoOnPrescription: z.boolean().optional(),
  showSignatureArea: z.boolean().optional(),
  minPasswordLength: z.coerce.number().int().min(6).max(32).optional(),
  sessionTimeoutMinutes: z.coerce.number().int().min(15).max(10080).optional(),
  requireSpecialChar: z.boolean().optional(),
});

router.patch('/', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const data = settingsSchema.parse(req.body);
    const settings = await prisma.clinicSettings.upsert({
      where: { id: 1 },
      update: data,
      create: { id: 1, ...data },
    });

    await logAudit({
      req,
      action: 'CLINIC_SETTINGS_UPDATED',
      entityType: 'ClinicSettings',
      entityId: '1',
      summary: 'Updated clinic & system settings',
    });

    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const entityType = req.query.entityType as string | undefined;
    const action = req.query.action as string | undefined;
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '30', 10)));

    const where = {
      ...(entityType ? { entityType } : {}),
      ...(action ? { action: { contains: action, mode: 'insensitive' as const } } : {}),
    };

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({
      logs,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/backup', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const [settings, roles, patientsCount, appointmentsCount, invoicesCount] = await Promise.all([
      prisma.clinicSettings.findUnique({ where: { id: 1 } }),
      prisma.role.findMany(),
      prisma.patient.count(),
      prisma.appointment.count(),
      prisma.invoice.count(),
    ]);

    await logAudit({
      req,
      action: 'DATABASE_BACKUP_EXPORTED',
      entityType: 'System',
      summary: 'Administrator triggered system metadata backup snapshot',
    });

    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="sree-priya-backup-${new Date().toISOString().slice(0, 10)}.json"`
    );
    res.json({
      exportedAt: new Date().toISOString(),
      clinicSettings: settings,
      roles,
      recordCounts: {
        patients: patientsCount,
        appointments: appointmentsCount,
        invoices: invoicesCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
