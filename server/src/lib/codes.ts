import { prisma } from './prisma.js';

export async function generatePatientCode(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `SPC-P-${year}-`;
  const last = await prisma.patient.findFirst({
    where: { patientCode: { startsWith: prefix } },
    orderBy: { patientCode: 'desc' },
    select: { patientCode: true },
  });
  const nextNum = last ? parseInt(last.patientCode.replace(prefix, ''), 10) + 1 : 1;
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

export async function generateSequentialCode(
  prefix: string,
  padLength: number,
  finder: (p: string) => Promise<string | null>
): Promise<string> {
  const lastCode = await finder(prefix);
  let nextNum = 1;
  if (lastCode) {
    const suffix = lastCode.replace(prefix, '');
    const parsed = parseInt(suffix, 10);
    if (!Number.isNaN(parsed)) nextNum = parsed + 1;
  }
  return `${prefix}${String(nextNum).padStart(padLength, '0')}`;
}

export async function generateAppointmentCode(): Promise<string> {
  const year = new Date().getFullYear();
  return generateSequentialCode(`SPC-APT-${year}-`, 4, async (prefix) => {
    const row = await prisma.appointment.findFirst({
      where: { appointmentCode: { startsWith: prefix } },
      orderBy: { appointmentCode: 'desc' },
      select: { appointmentCode: true },
    });
    return row?.appointmentCode ?? null;
  });
}

export async function generateConsultationCode(): Promise<string> {
  const year = new Date().getFullYear();
  return generateSequentialCode(`SPC-CON-${year}-`, 4, async (prefix) => {
    const row = await prisma.consultation.findFirst({
      where: { consultationCode: { startsWith: prefix } },
      orderBy: { consultationCode: 'desc' },
      select: { consultationCode: true },
    });
    return row?.consultationCode ?? null;
  });
}

export async function generatePrescriptionCode(): Promise<string> {
  const year = new Date().getFullYear();
  return generateSequentialCode(`SPC-RX-${year}-`, 4, async (prefix) => {
    const row = await prisma.prescription.findFirst({
      where: { prescriptionCode: { startsWith: prefix } },
      orderBy: { prescriptionCode: 'desc' },
      select: { prescriptionCode: true },
    });
    return row?.prescriptionCode ?? null;
  });
}

export async function generateTreatmentPlanCode(): Promise<string> {
  const year = new Date().getFullYear();
  return generateSequentialCode(`SPC-TP-${year}-`, 4, async (prefix) => {
    const row = await prisma.treatmentPlan.findFirst({
      where: { planCode: { startsWith: prefix } },
      orderBy: { planCode: 'desc' },
      select: { planCode: true },
    });
    return row?.planCode ?? null;
  });
}

export async function generateInvoiceNumber(customPrefix?: string): Promise<string> {
  const year = new Date().getFullYear();
  const basePrefix = `${customPrefix || 'SPC-INV'}-${year}-`;
  return generateSequentialCode(basePrefix, 4, async (prefix) => {
    const row = await prisma.invoice.findFirst({
      where: { invoiceNumber: { startsWith: prefix } },
      orderBy: { invoiceNumber: 'desc' },
      select: { invoiceNumber: true },
    });
    return row?.invoiceNumber ?? null;
  });
}

export async function generateReceiptNumber(): Promise<string> {
  const year = new Date().getFullYear();
  return generateSequentialCode(`SPC-RCPT-${year}-`, 4, async (prefix) => {
    const row = await prisma.payment.findFirst({
      where: { receiptNumber: { startsWith: prefix } },
      orderBy: { receiptNumber: 'desc' },
      select: { receiptNumber: true },
    });
    return row?.receiptNumber ?? null;
  });
}
