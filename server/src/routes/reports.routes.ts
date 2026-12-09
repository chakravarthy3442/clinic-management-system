import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRoles('ADMIN', 'RECEPTIONIST'));

interface ReportData {
  title: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  summary?: Record<string, string | number>;
}

async function buildReport(
  reportType: string,
  query: Record<string, string | undefined>
): Promise<ReportData> {
  const startDate = query.startDate ? new Date(`${query.startDate}T00:00:00.000Z`) : undefined;
  const endDate = query.endDate ? new Date(`${query.endDate}T23:59:59.999Z`) : undefined;
  const doctorId = query.doctorId || undefined;
  const treatmentId = query.treatmentId || undefined;
  const paymentMethod = query.paymentMethod as
    | 'CASH'
    | 'UPI'
    | 'CARD'
    | 'BANK_TRANSFER'
    | undefined;

  switch (reportType) {
    case 'daily-patients': {
      const targetStart = startDate ?? new Date(new Date().setHours(0, 0, 0, 0));
      const targetEnd = endDate ?? new Date(new Date().setHours(23, 59, 59, 999));
      const patients = await prisma.patient.findMany({
        where: { registrationDate: { gte: targetStart, lte: targetEnd } },
        orderBy: { registrationDate: 'desc' },
      });
      return {
        title: 'Daily Patient Report',
        columns: ['Patient ID', 'Full Name', 'Age/Gender', 'Phone', 'Blood Group', 'Registration Date'],
        rows: patients.map((p) => [
          p.patientCode,
          p.fullName,
          `${p.age} / ${p.gender}`,
          p.phone,
          p.bloodGroup || '-',
          p.registrationDate.toISOString().slice(0, 10),
        ]),
        summary: { 'Total Patients': patients.length },
      };
    }

    case 'monthly-patients': {
      const now = new Date();
      const targetStart = startDate ?? new Date(now.getFullYear(), now.getMonth(), 1);
      const targetEnd = endDate ?? now;
      const patients = await prisma.patient.findMany({
        where: { registrationDate: { gte: targetStart, lte: targetEnd } },
        orderBy: { registrationDate: 'desc' },
      });
      return {
        title: 'Monthly Patient Report',
        columns: ['Patient ID', 'Full Name', 'Age', 'Gender', 'Phone', 'Address', 'Registered'],
        rows: patients.map((p) => [
          p.patientCode,
          p.fullName,
          p.age,
          p.gender,
          p.phone,
          p.address,
          p.registrationDate.toISOString().slice(0, 10),
        ]),
        summary: { 'Monthly Registrations': patients.length },
      };
    }

    case 'appointments': {
      const appointments = await prisma.appointment.findMany({
        where: {
          ...(doctorId ? { doctorId } : {}),
          ...(startDate || endDate
            ? {
                appointmentDate: {
                  ...(startDate ? { gte: startDate } : {}),
                  ...(endDate ? { lte: endDate } : {}),
                },
              }
            : {}),
        },
        include: {
          patient: { select: { patientCode: true, fullName: true } },
          doctor: { select: { fullName: true } },
        },
        orderBy: [{ appointmentDate: 'desc' }, { timeSlot: 'asc' }],
      });
      return {
        title: 'Appointment Report',
        columns: ['Code', 'Token', 'Date', 'Time', 'Patient', 'Doctor', 'Type', 'Status'],
        rows: appointments.map((a) => [
          a.appointmentCode,
          a.tokenNumber ?? '-',
          a.appointmentDate.toISOString().slice(0, 10),
          a.timeSlot,
          `${a.patient.fullName} (${a.patient.patientCode})`,
          a.doctor.fullName,
          a.appointmentType,
          a.status,
        ]),
        summary: { 'Total Appointments': appointments.length },
      };
    }

    case 'doctor-consultations': {
      const doctors = await prisma.doctor.findMany({
        where: doctorId ? { id: doctorId } : undefined,
        include: {
          consultations: {
            where:
              startDate || endDate
                ? {
                    consultationDate: {
                      ...(startDate ? { gte: startDate } : {}),
                      ...(endDate ? { lte: endDate } : {}),
                    },
                  }
                : undefined,
          },
          appointments: {
            where:
              startDate || endDate
                ? {
                    appointmentDate: {
                      ...(startDate ? { gte: startDate } : {}),
                      ...(endDate ? { lte: endDate } : {}),
                    },
                  }
                : undefined,
          },
        },
      });
      return {
        title: 'Doctor-wise Consultation Report',
        columns: ['Doctor ID', 'Doctor Name', 'Specialization', 'Appointments', 'Consultations', 'Finalized'],
        rows: doctors.map((d) => [
          d.doctorCode,
          d.fullName,
          d.specialization,
          d.appointments.length,
          d.consultations.length,
          d.consultations.filter((c) => c.status === 'FINALIZED').length,
        ]),
        summary: { 'Doctors Count': doctors.length },
      };
    }

    case 'revenue': {
      const invoices = await prisma.invoice.findMany({
        where:
          startDate || endDate
            ? {
                invoiceDate: {
                  ...(startDate ? { gte: startDate } : {}),
                  ...(endDate ? { lte: endDate } : {}),
                },
              }
            : undefined,
        include: { patient: { select: { patientCode: true, fullName: true } } },
        orderBy: { invoiceDate: 'desc' },
      });
      const totalBilled = invoices.reduce((s, i) => s + i.totalAmount, 0);
      const totalCollected = invoices.reduce((s, i) => s + i.paidAmount, 0);
      return {
        title: 'Revenue Report',
        columns: [
          'Invoice #',
          'Date',
          'Patient',
          'Consultation (₹)',
          'Treatment (₹)',
          'Medicine (₹)',
          'Total (₹)',
          'Paid (₹)',
          'Balance (₹)',
          'Status',
        ],
        rows: invoices.map((i) => [
          i.invoiceNumber,
          i.invoiceDate.toISOString().slice(0, 10),
          `${i.patient.fullName} (${i.patient.patientCode})`,
          i.consultationFee,
          i.treatmentCharges,
          i.medicineCharges,
          i.totalAmount,
          i.paidAmount,
          i.balanceAmount,
          i.status,
        ]),
        summary: {
          'Total Billed (₹)': Number(totalBilled.toFixed(2)),
          'Total Collected (₹)': Number(totalCollected.toFixed(2)),
        },
      };
    }

    case 'payments': {
      const payments = await prisma.payment.findMany({
        where: {
          ...(paymentMethod ? { paymentMethod } : {}),
          ...(startDate || endDate
            ? {
                paymentDate: {
                  ...(startDate ? { gte: startDate } : {}),
                  ...(endDate ? { lte: endDate } : {}),
                },
              }
            : {}),
        },
        include: {
          patient: { select: { patientCode: true, fullName: true } },
          invoice: { select: { invoiceNumber: true } },
        },
        orderBy: { paymentDate: 'desc' },
      });
      const total = payments.reduce((s, p) => s + p.amount, 0);
      return {
        title: 'Payment Report',
        columns: ['Receipt #', 'Invoice #', 'Date', 'Patient', 'Method', 'Amount (₹)', 'Reference'],
        rows: payments.map((p) => [
          p.receiptNumber,
          p.invoice.invoiceNumber,
          p.paymentDate.toISOString().slice(0, 10),
          `${p.patient.fullName} (${p.patient.patientCode})`,
          p.paymentMethod,
          p.amount,
          p.transactionReference || '-',
        ]),
        summary: { 'Total Payments (₹)': Number(total.toFixed(2)), Transactions: payments.length },
      };
    }

    case 'outstanding-payments': {
      const invoices = await prisma.invoice.findMany({
        where: {
          status: { in: ['UNPAID', 'PARTIAL'] },
          balanceAmount: { gt: 0 },
        },
        include: { patient: { select: { patientCode: true, fullName: true, phone: true } } },
        orderBy: { invoiceDate: 'asc' },
      });
      const totalDue = invoices.reduce((s, i) => s + i.balanceAmount, 0);
      return {
        title: 'Outstanding Payment Report',
        columns: ['Invoice #', 'Date', 'Patient', 'Phone', 'Total (₹)', 'Paid (₹)', 'Balance Due (₹)', 'Status'],
        rows: invoices.map((i) => [
          i.invoiceNumber,
          i.invoiceDate.toISOString().slice(0, 10),
          `${i.patient.fullName} (${i.patient.patientCode})`,
          i.patient.phone,
          i.totalAmount,
          i.paidAmount,
          i.balanceAmount,
          i.status,
        ]),
        summary: { 'Total Outstanding (₹)': Number(totalDue.toFixed(2)), Invoices: invoices.length },
      };
    }

    case 'treatments': {
      const plans = await prisma.treatmentPlan.findMany({
        where: {
          ...(doctorId ? { doctorId } : {}),
          ...(treatmentId ? { treatmentId } : {}),
        },
        include: {
          patient: { select: { patientCode: true, fullName: true } },
          doctor: { select: { fullName: true } },
          sessions: true,
        },
        orderBy: { createdAt: 'desc' },
      });
      return {
        title: 'Treatment Report',
        columns: ['Plan Code', 'Patient', 'Doctor', 'Treatment', 'Sessions', 'Completed', 'Start Date', 'Status'],
        rows: plans.map((p) => [
          p.planCode,
          `${p.patient.fullName} (${p.patient.patientCode})`,
          p.doctor.fullName,
          p.treatmentName,
          p.numberOfSessions,
          p.sessions.filter((s) => s.status === 'COMPLETED').length,
          p.startDate.toISOString().slice(0, 10),
          p.status,
        ]),
        summary: { 'Total Treatment Plans': plans.length },
      };
    }

    case 'medicine-sales': {
      const sales = await prisma.inventoryTransaction.findMany({
        where: {
          transactionType: 'SALE',
          ...(startDate || endDate
            ? {
                createdAt: {
                  ...(startDate ? { gte: startDate } : {}),
                  ...(endDate ? { lte: endDate } : {}),
                },
              }
            : {}),
        },
        include: {
          medicine: { select: { medicineCode: true, name: true, ayurvedicCategory: true } },
          batch: { select: { batchNumber: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      const totalUnits = sales.reduce((s, x) => s + Math.abs(x.quantity), 0);
      const totalValue = sales.reduce((s, x) => s + Math.abs(x.quantity) * (x.unitPrice || 0), 0);
      return {
        title: 'Medicine Sales Report',
        columns: ['Date', 'Medicine Code', 'Medicine Name', 'Category', 'Batch', 'Qty Sold', 'Unit Price (₹)', 'Reference'],
        rows: sales.map((s) => [
          s.createdAt.toISOString().slice(0, 10),
          s.medicine.medicineCode,
          s.medicine.name,
          s.medicine.ayurvedicCategory,
          s.batch?.batchNumber || '-',
          Math.abs(s.quantity),
          s.unitPrice ?? 0,
          s.referenceId || s.notes || '-',
        ]),
        summary: { 'Units Sold': totalUnits, 'Total Sales Value (₹)': Number(totalValue.toFixed(2)) },
      };
    }

    case 'inventory': {
      const medicines = await prisma.medicine.findMany({
        include: { batches: true },
        orderBy: { name: 'asc' },
      });
      return {
        title: 'Inventory Report',
        columns: ['Code', 'Medicine', 'Category', 'Manufacturer', 'Available Qty', 'Reorder Level', 'Nearest Expiry', 'Status'],
        rows: medicines.map((m) => {
          const qty = m.batches.reduce((s, b) => s + b.availableQuantity, 0);
          const activeBatches = m.batches
            .filter((b) => b.availableQuantity > 0)
            .sort((a, b) => a.expiryDate.getTime() - b.expiryDate.getTime());
          const status = qty === 0 ? 'OUT OF STOCK' : qty <= m.reorderLevel ? 'LOW STOCK' : 'IN STOCK';
          return [
            m.medicineCode,
            m.name,
            m.ayurvedicCategory,
            m.manufacturer,
            qty,
            m.reorderLevel,
            activeBatches[0] ? activeBatches[0].expiryDate.toISOString().slice(0, 10) : '-',
            status,
          ];
        }),
        summary: { 'Total SKUs': medicines.length },
      };
    }

    case 'follow-ups': {
      const consultations = await prisma.consultation.findMany({
        where: {
          followUpDate: { not: null },
          ...(doctorId ? { doctorId } : {}),
        },
        include: {
          patient: { select: { patientCode: true, fullName: true, phone: true } },
          doctor: { select: { fullName: true } },
        },
        orderBy: { followUpDate: 'asc' },
      });
      return {
        title: 'Follow-up Report',
        columns: ['Consultation', 'Patient', 'Phone', 'Doctor', 'Follow-up Date', 'Completed', 'Instructions'],
        rows: consultations.map((c) => [
          c.consultationCode,
          `${c.patient.fullName} (${c.patient.patientCode})`,
          c.patient.phone,
          c.doctor.fullName,
          c.followUpDate ? c.followUpDate.toISOString().slice(0, 10) : '-',
          c.followUpCompleted ? 'Yes' : 'Pending',
          c.followUpInstructions || '-',
        ]),
        summary: { 'Total Follow-ups': consultations.length },
      };
    }

    default:
      throw new Error(`Unknown report type: ${reportType}`);
  }
}

router.get('/:reportType', async (req, res, next) => {
  try {
    const report = await buildReport(
      req.params.reportType,
      req.query as Record<string, string | undefined>
    );
    res.json({ report });
  } catch (err) {
    next(err);
  }
});

router.get('/:reportType/export/excel', async (req, res, next) => {
  try {
    const report = await buildReport(
      req.params.reportType,
      req.query as Record<string, string | undefined>
    );

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Sree Priya Clinic';
    const sheet = workbook.addWorksheet(report.title.slice(0, 30));

    sheet.addRow(['SREE PRIYA CLINIC — Traditional Ayurveda, Holistic Healing.']);
    sheet.addRow([report.title, `Generated: ${new Date().toLocaleString('en-IN')}`]);
    sheet.addRow([]);
    const headerRow = sheet.addRow(report.columns);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF164B36' },
    };

    for (const r of report.rows) {
      sheet.addRow(r);
    }

    if (report.summary) {
      sheet.addRow([]);
      for (const [k, v] of Object.entries(report.summary)) {
        sheet.addRow([k, v]);
      }
    }

    sheet.columns.forEach((col) => {
      col.width = 22;
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="sree-priya-${req.params.reportType}.xlsx"`
    );
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

router.get('/:reportType/export/pdf', async (req, res, next) => {
  try {
    const report = await buildReport(
      req.params.reportType,
      req.query as Record<string, string | undefined>
    );

    const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="sree-priya-${req.params.reportType}.pdf"`
    );
    doc.pipe(res);

    doc.fontSize(16).fillColor('#164B36').text('SREE PRIYA CLINIC', { align: 'left' });
    doc.fontSize(10).fillColor('#80664A').text('Traditional Ayurveda, Holistic Healing.');
    doc.moveDown(0.5);
    doc.fontSize(13).fillColor('#1D2B24').text(report.title);
    doc.fontSize(9).fillColor('#555').text(`Generated on: ${new Date().toLocaleString('en-IN')}`);
    doc.moveDown(1);

    doc.fontSize(9).fillColor('#164B36').text(report.columns.join('  |  '));
    doc.moveTo(36, doc.y + 2).lineTo(800, doc.y + 2).stroke('#C5A45B');
    doc.moveDown(0.5);

    doc.fillColor('#222').fontSize(8.5);
    for (const row of report.rows.slice(0, 80)) {
      doc.text(row.map((c) => String(c)).join('  |  '));
      doc.moveDown(0.25);
    }

    if (report.summary) {
      doc.moveDown(0.8);
      doc.fontSize(10).fillColor('#164B36').text('Summary');
      for (const [k, v] of Object.entries(report.summary)) {
        doc.fontSize(9).fillColor('#222').text(`${k}: ${v}`);
      }
    }

    doc.end();
  } catch (err) {
    next(err);
  }
});

export default router;
