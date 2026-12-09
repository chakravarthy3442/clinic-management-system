import { Router } from 'express';
import { z } from 'zod';
import { logAudit } from '../lib/audit.js';
import { generateInvoiceNumber, generateReceiptNumber } from '../lib/codes.js';
import { createNotification } from '../lib/notifications.js';
import { prisma } from '../lib/prisma.js';
import { broadcastEvent } from '../lib/ws.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/invoices', requireRoles('RECEPTIONIST', 'ADMIN'), async (req, res, next) => {
  try {
    const patientId = req.query.patientId as string | undefined;
    const status = req.query.status as string | undefined;
    const search = (req.query.search as string | undefined)?.trim();

    const invoices = await prisma.invoice.findMany({
      where: {
        ...(patientId ? { patientId } : {}),
        ...(status ? { status: status as 'UNPAID' | 'PARTIAL' | 'PAID' | 'VOID' } : {}),
        ...(search
          ? {
              OR: [
                { invoiceNumber: { contains: search, mode: 'insensitive' } },
                { patient: { fullName: { contains: search, mode: 'insensitive' } } },
                { patient: { patientCode: { contains: search, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        patient: {
          select: { id: true, patientCode: true, fullName: true, phone: true, age: true, gender: true },
        },
        appointment: {
          select: { id: true, appointmentCode: true, doctor: { select: { fullName: true } } },
        },
        items: true,
        payments: { orderBy: { paymentDate: 'desc' } },
      },
      orderBy: { invoiceDate: 'desc' },
    });

    res.json({ invoices });
  } catch (err) {
    next(err);
  }
});

router.get('/invoices/:id', requireRoles('RECEPTIONIST', 'ADMIN'), async (req, res, next) => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: String(req.params.id) },
      include: {
        patient: true,
        appointment: { include: { doctor: true } },
        items: true,
        payments: {
          include: { receivedBy: { select: { fullName: true } } },
          orderBy: { paymentDate: 'desc' },
        },
      },
    });
    if (!invoice) {
      res.status(404).json({ error: 'Invoice not found.' });
      return;
    }
    res.json({ invoice });
  } catch (err) {
    next(err);
  }
});

const invoiceItemInputSchema = z.object({
  itemType: z.enum(['CONSULTATION', 'TREATMENT', 'MEDICINE', 'OTHER']),
  description: z.string().trim().min(1),
  quantity: z.coerce.number().int().min(1).default(1),
  unitPrice: z.coerce.number().min(0),
  medicineId: z.string().optional().nullable(),
  batchId: z.string().optional().nullable(),
  treatmentId: z.string().optional().nullable(),
});

const createInvoiceSchema = z.object({
  patientId: z.string().min(1),
  appointmentId: z.string().optional().nullable(),
  consultationFee: z.coerce.number().min(0).default(0),
  treatmentCharges: z.coerce.number().min(0).default(0),
  medicineCharges: z.coerce.number().min(0).default(0),
  otherCharges: z.coerce.number().min(0).default(0),
  discount: z.coerce.number().min(0).default(0),
  taxPercent: z.coerce.number().min(0).max(50).default(0),
  notes: z.string().trim().optional().nullable(),
  items: z.array(invoiceItemInputSchema).optional(),
  amountPaidNow: z.coerce.number().min(0).optional().default(0),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER']).optional().default('CASH'),
  transactionReference: z.string().trim().optional().nullable(),
});

router.post('/invoices', requireRoles('RECEPTIONIST', 'ADMIN'), async (req, res, next) => {
  try {
    const data = createInvoiceSchema.parse(req.body);
    const settings = await prisma.clinicSettings.findUnique({ where: { id: 1 } });
    const invoiceNumber = await generateInvoiceNumber(settings?.invoicePrefix);

    const itemsToCreate =
      data.items && data.items.length > 0
        ? data.items.map((it) => ({
            ...it,
            totalPrice: Number((it.quantity * it.unitPrice).toFixed(2)),
          }))
        : [
            ...(data.consultationFee > 0
              ? [
                  {
                    itemType: 'CONSULTATION' as const,
                    description: 'Doctor Consultation Fee',
                    quantity: 1,
                    unitPrice: data.consultationFee,
                    totalPrice: data.consultationFee,
                  },
                ]
              : []),
            ...(data.treatmentCharges > 0
              ? [
                  {
                    itemType: 'TREATMENT' as const,
                    description: 'Ayurvedic Therapy / Treatment Charges',
                    quantity: 1,
                    unitPrice: data.treatmentCharges,
                    totalPrice: data.treatmentCharges,
                  },
                ]
              : []),
            ...(data.medicineCharges > 0
              ? [
                  {
                    itemType: 'MEDICINE' as const,
                    description: 'Ayurvedic Medicines',
                    quantity: 1,
                    unitPrice: data.medicineCharges,
                    totalPrice: data.medicineCharges,
                  },
                ]
              : []),
            ...(data.otherCharges > 0
              ? [
                  {
                    itemType: 'OTHER' as const,
                    description: 'Other Clinic Charges',
                    quantity: 1,
                    unitPrice: data.otherCharges,
                    totalPrice: data.otherCharges,
                  },
                ]
              : []),
          ];

    const consultationFee = itemsToCreate
      .filter((i) => i.itemType === 'CONSULTATION')
      .reduce((s, i) => s + i.totalPrice, 0);
    const treatmentCharges = itemsToCreate
      .filter((i) => i.itemType === 'TREATMENT')
      .reduce((s, i) => s + i.totalPrice, 0);
    const medicineCharges = itemsToCreate
      .filter((i) => i.itemType === 'MEDICINE')
      .reduce((s, i) => s + i.totalPrice, 0);
    const otherCharges = itemsToCreate
      .filter((i) => i.itemType === 'OTHER')
      .reduce((s, i) => s + i.totalPrice, 0);

    const subtotal = Number(
      (consultationFee + treatmentCharges + medicineCharges + otherCharges).toFixed(2)
    );
    const taxable = Math.max(0, subtotal - data.discount);
    const taxAmount = Number(((taxable * data.taxPercent) / 100).toFixed(2));
    const totalAmount = Number((taxable + taxAmount).toFixed(2));

    if (data.amountPaidNow > totalAmount) {
      res.status(400).json({ error: 'Initial payment cannot exceed total invoice amount.' });
      return;
    }

    const paidAmount = Number(data.amountPaidNow.toFixed(2));
    const balanceAmount = Number((totalAmount - paidAmount).toFixed(2));
    const status =
      balanceAmount <= 0 && totalAmount > 0
        ? 'PAID'
        : paidAmount > 0
          ? 'PARTIAL'
          : totalAmount === 0
            ? 'PAID'
            : 'UNPAID';

    const receiptNumber = paidAmount > 0 ? await generateReceiptNumber() : null;

    const invoice = await prisma.$transaction(async (tx) => {
      // Deduct medicine inventory if medicineId was linked on line items
      for (const item of itemsToCreate) {
        if (item.itemType === 'MEDICINE' && item.medicineId) {
          const batches = await tx.medicineBatch.findMany({
            where: { medicineId: item.medicineId, availableQuantity: { gt: 0 } },
            orderBy: { expiryDate: 'asc' },
          });
          const avail = batches.reduce((s, b) => s + b.availableQuantity, 0);
          if (avail < item.quantity) {
            throw new Error(`Insufficient inventory stock for medicine item: ${item.description}`);
          }
          let rem = item.quantity;
          for (const batch of batches) {
            if (rem <= 0) break;
            const take = Math.min(rem, batch.availableQuantity);
            await tx.medicineBatch.update({
              where: { id: batch.id },
              data: { availableQuantity: { decrement: take } },
            });
            await tx.inventoryTransaction.create({
              data: {
                medicineId: item.medicineId,
                batchId: batch.id,
                transactionType: 'SALE',
                quantity: -take,
                unitPrice: item.unitPrice,
                referenceType: 'Invoice',
                referenceId: invoiceNumber,
                notes: `Sold via ${invoiceNumber}`,
                performedById: req.user!.id,
              },
            });
            rem -= take;
          }
        }
      }

      const createdInvoice = await tx.invoice.create({
        data: {
          invoiceNumber,
          patientId: data.patientId,
          appointmentId: data.appointmentId || null,
          consultationFee,
          treatmentCharges,
          medicineCharges,
          otherCharges,
          subtotal,
          discount: data.discount,
          taxPercent: data.taxPercent,
          taxAmount,
          totalAmount,
          paidAmount,
          balanceAmount,
          status,
          notes: data.notes || null,
          createdById: req.user!.id,
          items: {
            create: itemsToCreate.map((i) => ({
              itemType: i.itemType,
              description: i.description,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              totalPrice: i.totalPrice,
              medicineId: i.medicineId || null,
              batchId: i.batchId || null,
              treatmentId: i.treatmentId || null,
            })),
          },
          ...(paidAmount > 0 && receiptNumber
            ? {
                payments: {
                  create: {
                    receiptNumber,
                    patientId: data.patientId,
                    amount: paidAmount,
                    paymentMethod: data.paymentMethod,
                    transactionReference: data.transactionReference || null,
                    receivedById: req.user!.id,
                  },
                },
              }
            : {}),
        },
        include: {
          patient: { select: { id: true, patientCode: true, fullName: true, phone: true } },
          items: true,
          payments: true,
        },
      });

      if (data.appointmentId && status === 'PAID') {
        await tx.appointment.update({
          where: { id: data.appointmentId },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });
      }

      return createdInvoice;
    });

    await logAudit({
      req,
      action: 'INVOICE_CREATED',
      entityType: 'Invoice',
      entityId: invoice.id,
      summary: `Generated invoice ${invoice.invoiceNumber} for ${invoice.patient.fullName} (Total ₹${invoice.totalAmount}, Paid ₹${invoice.paidAmount})`,
    });

    if (paidAmount > 0) {
      await createNotification({
        recipientRole: 'ADMIN',
        title: 'Payment Received',
        message: `₹${paidAmount} collected via ${data.paymentMethod} for ${invoice.invoiceNumber}.`,
        category: 'PAYMENT',
        referenceType: 'Invoice',
        referenceId: invoice.id,
      });
    }

    broadcastEvent('invoice:updated', { invoiceId: invoice.id });

    res.status(201).json({ invoice });
  } catch (err) {
    next(err);
  }
});

const recordPaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER']),
  transactionReference: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

router.post(
  '/invoices/:id/payments',
  requireRoles('RECEPTIONIST', 'ADMIN'),
  async (req, res, next) => {
    try {
      const data = recordPaymentSchema.parse(req.body);
      const invoice = await prisma.invoice.findUnique({
        where: { id: String(req.params.id) },
        include: { patient: { select: { fullName: true } } },
      });

      if (!invoice) {
        res.status(404).json({ error: 'Invoice not found.' });
        return;
      }
      if (invoice.status === 'VOID') {
        res.status(400).json({ error: 'Cannot record payment on a voided invoice.' });
        return;
      }
      if (data.amount > invoice.balanceAmount + 0.01) {
        res.status(400).json({
          error: `Payment amount (₹${data.amount}) exceeds remaining balance (₹${invoice.balanceAmount}).`,
        });
        return;
      }

      const receiptNumber = await generateReceiptNumber();
      const nextPaid = Number((invoice.paidAmount + data.amount).toFixed(2));
      const nextBalance = Math.max(0, Number((invoice.totalAmount - nextPaid).toFixed(2)));
      const nextStatus = nextBalance <= 0 ? 'PAID' : 'PARTIAL';

      const result = await prisma.$transaction(async (tx) => {
        const payment = await tx.payment.create({
          data: {
            receiptNumber,
            invoiceId: invoice.id,
            patientId: invoice.patientId,
            amount: data.amount,
            paymentMethod: data.paymentMethod,
            transactionReference: data.transactionReference || null,
            notes: data.notes || null,
            receivedById: req.user!.id,
          },
        });

        const updatedInvoice = await tx.invoice.update({
          where: { id: invoice.id },
          data: {
            paidAmount: nextPaid,
            balanceAmount: nextBalance,
            status: nextStatus,
          },
          include: {
            patient: true,
            items: true,
            payments: { orderBy: { paymentDate: 'desc' } },
          },
        });

        return { payment, invoice: updatedInvoice };
      });

      await logAudit({
        req,
        action: 'PAYMENT_RECORDED',
        entityType: 'Payment',
        entityId: result.payment.id,
        summary: `Recorded payment ${receiptNumber} of ₹${data.amount} via ${data.paymentMethod} for ${invoice.invoiceNumber}`,
      });

      await createNotification({
        recipientRole: 'ADMIN',
        title: 'Payment Recorded',
        message: `${receiptNumber}: ₹${data.amount} (${data.paymentMethod}) received for ${invoice.invoiceNumber}.`,
        category: 'PAYMENT',
        referenceType: 'Invoice',
        referenceId: invoice.id,
      });

      broadcastEvent('invoice:updated', { invoiceId: invoice.id });

      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

router.get('/payments', requireRoles('RECEPTIONIST', 'ADMIN'), async (req, res, next) => {
  try {
    const paymentMethod = req.query.paymentMethod as string | undefined;
    const payments = await prisma.payment.findMany({
      where: paymentMethod
        ? { paymentMethod: paymentMethod as 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' }
        : undefined,
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true } },
        invoice: { select: { id: true, invoiceNumber: true, totalAmount: true, balanceAmount: true } },
        receivedBy: { select: { fullName: true } },
      },
      orderBy: { paymentDate: 'desc' },
      take: 200,
    });
    res.json({ payments });
  } catch (err) {
    next(err);
  }
});

export default router;
