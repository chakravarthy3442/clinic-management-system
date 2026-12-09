import { Router } from 'express';
import { z } from 'zod';
import { logAudit } from '../lib/audit.js';
import { generateSequentialCode } from '../lib/codes.js';
import { createNotification } from '../lib/notifications.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/medicines', async (req, res, next) => {
  try {
    const search = (req.query.search as string | undefined)?.trim();
    const medicines = await prisma.medicine.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { ayurvedicCategory: { contains: search, mode: 'insensitive' } },
              { medicineCode: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      include: {
        batches: {
          include: { supplier: { select: { id: true, name: true } } },
          orderBy: { expiryDate: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    const now = new Date();
    const soonThreshold = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

    const enriched = medicines.map((m) => {
      const totalAvailable = m.batches.reduce((s, b) => s + b.availableQuantity, 0);
      const activeBatches = m.batches.filter((b) => b.availableQuantity > 0);
      const nearestExpiry = activeBatches[0]?.expiryDate ?? null;
      const hasExpired = activeBatches.some((b) => b.expiryDate < now);
      const isExpiringSoon = activeBatches.some(
        (b) => b.expiryDate >= now && b.expiryDate <= soonThreshold
      );
      const stockStatus =
        totalAvailable === 0
          ? 'OUT_OF_STOCK'
          : totalAvailable <= m.reorderLevel
            ? 'LOW_STOCK'
            : 'IN_STOCK';

      return {
        ...m,
        totalAvailable,
        nearestExpiry,
        hasExpired,
        isExpiringSoon,
        stockStatus,
        defaultSellingPrice: activeBatches[0]?.sellingPrice ?? m.batches[0]?.sellingPrice ?? 0,
      };
    });

    res.json({ medicines: enriched });
  } catch (err) {
    next(err);
  }
});

const medicineSchema = z.object({
  name: z.string().trim().min(2),
  ayurvedicCategory: z.string().trim().min(2),
  manufacturer: z.string().trim().min(2),
  unit: z.string().trim().default('Bottle'),
  reorderLevel: z.coerce.number().int().min(0).default(10),
  description: z.string().trim().optional().nullable(),
});

router.post('/medicines', requireRoles('ADMIN', 'PHARMACIST'), async (req, res, next) => {
  try {
    const data = medicineSchema.parse(req.body);
    const medicineCode = await generateSequentialCode('SPC-MED-', 3, async (p) => {
      const last = await prisma.medicine.findFirst({
        where: { medicineCode: { startsWith: p } },
        orderBy: { medicineCode: 'desc' },
        select: { medicineCode: true },
      });
      return last?.medicineCode ?? null;
    });

    const medicine = await prisma.medicine.create({
      data: { medicineCode, ...data },
    });

    await logAudit({
      req,
      action: 'MEDICINE_CREATED',
      entityType: 'Medicine',
      entityId: medicine.id,
      summary: `Added medicine ${medicine.name} (${medicine.medicineCode})`,
    });

    res.status(201).json({ medicine });
  } catch (err) {
    next(err);
  }
});

router.patch('/medicines/:id', requireRoles('ADMIN', 'PHARMACIST'), async (req, res, next) => {
  try {
    const data = medicineSchema.partial().parse(req.body);
    const medicine = await prisma.medicine.update({
      where: { id: String(req.params.id) },
      data,
    });
    res.json({ medicine });
  } catch (err) {
    next(err);
  }
});

const stockInSchema = z.object({
  supplierId: z.string().optional().nullable(),
  batchNumber: z.string().trim().min(1),
  purchasePrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  quantity: z.coerce.number().int().min(1),
  expiryDate: z.string().min(10),
  notes: z.string().trim().optional(),
});

router.post('/medicines/:id/stock-in', requireRoles('ADMIN', 'PHARMACIST'), async (req, res, next) => {
  try {
    const data = stockInSchema.parse(req.body);
    const medicine = await prisma.medicine.findUnique({ where: { id: String(req.params.id) } });
    if (!medicine) {
      res.status(404).json({ error: 'Medicine not found.' });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const existingBatch = await tx.medicineBatch.findUnique({
        where: {
          medicineId_batchNumber: {
            medicineId: medicine.id,
            batchNumber: data.batchNumber,
          },
        },
      });

      const batch = existingBatch
        ? await tx.medicineBatch.update({
            where: { id: existingBatch.id },
            data: {
              availableQuantity: { increment: data.quantity },
              initialQuantity: { increment: data.quantity },
              purchasePrice: data.purchasePrice,
              sellingPrice: data.sellingPrice,
              expiryDate: new Date(data.expiryDate),
              supplierId: data.supplierId || existingBatch.supplierId,
            },
          })
        : await tx.medicineBatch.create({
            data: {
              medicineId: medicine.id,
              supplierId: data.supplierId || null,
              batchNumber: data.batchNumber,
              purchasePrice: data.purchasePrice,
              sellingPrice: data.sellingPrice,
              initialQuantity: data.quantity,
              availableQuantity: data.quantity,
              expiryDate: new Date(data.expiryDate),
            },
          });

      await tx.inventoryTransaction.create({
        data: {
          medicineId: medicine.id,
          batchId: batch.id,
          transactionType: 'STOCK_IN',
          quantity: data.quantity,
          unitPrice: data.purchasePrice,
          notes: data.notes || `Stock in batch ${data.batchNumber}`,
          performedById: req.user!.id,
        },
      });

      return batch;
    });

    await logAudit({
      req,
      action: 'MEDICINE_STOCK_IN',
      entityType: 'MedicineBatch',
      entityId: result.id,
      summary: `Stocked in ${data.quantity} units of ${medicine.name} (Batch ${data.batchNumber})`,
    });

    res.status(201).json({ batch: result });
  } catch (err) {
    next(err);
  }
});

const stockOutSchema = z.object({
  batchId: z.string().optional(),
  quantity: z.coerce.number().int().min(1),
  transactionType: z.enum(['STOCK_OUT', 'SALE', 'ADJUSTMENT', 'EXPIRED_WRITE_OFF']).default('STOCK_OUT'),
  notes: z.string().trim().optional(),
});

router.post(
  '/medicines/:id/stock-out',
  requireRoles('ADMIN', 'PHARMACIST', 'RECEPTIONIST'),
  async (req, res, next) => {
    try {
      const data = stockOutSchema.parse(req.body);
      const medicine = await prisma.medicine.findUnique({
        where: { id: String(req.params.id) },
        include: { batches: { where: { availableQuantity: { gt: 0 } }, orderBy: { expiryDate: 'asc' } } },
      });

      if (!medicine) {
        res.status(404).json({ error: 'Medicine not found.' });
        return;
      }

      const totalAvailable = medicine.batches.reduce((s, b) => s + b.availableQuantity, 0);
      if (totalAvailable < data.quantity) {
        res.status(400).json({
          error: `Insufficient stock for ${medicine.name}. Available: ${totalAvailable}, requested: ${data.quantity}.`,
        });
        return;
      }

      await prisma.$transaction(async (tx) => {
        let remaining = data.quantity;
        const orderedBatches = data.batchId
          ? [
              ...medicine.batches.filter((b) => b.id === data.batchId),
              ...medicine.batches.filter((b) => b.id !== data.batchId),
            ]
          : medicine.batches;

        for (const batch of orderedBatches) {
          if (remaining <= 0) break;
          const deduct = Math.min(remaining, batch.availableQuantity);
          await tx.medicineBatch.update({
            where: { id: batch.id },
            data: { availableQuantity: { decrement: deduct } },
          });
          await tx.inventoryTransaction.create({
            data: {
              medicineId: medicine.id,
              batchId: batch.id,
              transactionType: data.transactionType,
              quantity: -deduct,
              unitPrice: batch.sellingPrice,
              notes: data.notes || `${data.transactionType} from batch ${batch.batchNumber}`,
              performedById: req.user!.id,
            },
          });
          remaining -= deduct;
        }
      });

      const remainingAfter = totalAvailable - data.quantity;
      if (remainingAfter <= medicine.reorderLevel) {
        await createNotification({
          recipientRole: 'ADMIN',
          title: 'Low Stock Alert',
          message: `${medicine.name} (${medicine.medicineCode}) is down to ${remainingAfter} ${medicine.unit}(s).`,
          category: 'INVENTORY',
          referenceType: 'Medicine',
          referenceId: medicine.id,
        });
      }

      res.json({ message: 'Stock updated successfully.', remainingStock: remainingAfter });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/suppliers', async (_req, res, next) => {
  try {
    const suppliers = await prisma.supplier.findMany({
      include: { _count: { select: { batches: true } } },
      orderBy: { name: 'asc' },
    });
    res.json({ suppliers });
  } catch (err) {
    next(err);
  }
});

const supplierSchema = z.object({
  name: z.string().trim().min(2),
  contactPerson: z.string().trim().optional().nullable(),
  phone: z.string().trim().min(6),
  email: z.string().trim().email().optional().or(z.literal('')).nullable(),
  address: z.string().trim().optional().nullable(),
  gstNumber: z.string().trim().optional().nullable(),
});

router.post('/suppliers', requireRoles('ADMIN', 'PHARMACIST'), async (req, res, next) => {
  try {
    const data = supplierSchema.parse(req.body);
    const supplierCode = await generateSequentialCode('SPC-SUP-', 3, async (p) => {
      const last = await prisma.supplier.findFirst({
        where: { supplierCode: { startsWith: p } },
        orderBy: { supplierCode: 'desc' },
        select: { supplierCode: true },
      });
      return last?.supplierCode ?? null;
    });
    const supplier = await prisma.supplier.create({
      data: { supplierCode, ...data, email: data.email || null },
    });
    res.status(201).json({ supplier });
  } catch (err) {
    next(err);
  }
});

router.get('/transactions', async (_req, res, next) => {
  try {
    const transactions = await prisma.inventoryTransaction.findMany({
      include: {
        medicine: { select: { medicineCode: true, name: true, unit: true } },
        batch: { select: { batchNumber: true } },
        performedBy: { select: { fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ transactions });
  } catch (err) {
    next(err);
  }
});

router.get('/alerts', async (_req, res, next) => {
  try {
    const now = new Date();
    const soon = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

    const [medicines, expiringBatches] = await Promise.all([
      prisma.medicine.findMany({ where: { isActive: true }, include: { batches: true } }),
      prisma.medicineBatch.findMany({
        where: { availableQuantity: { gt: 0 }, expiryDate: { lte: soon } },
        include: { medicine: { select: { name: true, medicineCode: true } } },
        orderBy: { expiryDate: 'asc' },
      }),
    ]);

    const lowStock = medicines
      .map((m) => ({
        id: m.id,
        medicineCode: m.medicineCode,
        name: m.name,
        availableQuantity: m.batches.reduce((s, b) => s + b.availableQuantity, 0),
        reorderLevel: m.reorderLevel,
      }))
      .filter((m) => m.availableQuantity <= m.reorderLevel);

    res.json({ lowStock, expiringBatches });
  } catch (err) {
    next(err);
  }
});

export default router;
