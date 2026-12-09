import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate } from './format';

export interface ClinicBrandingInfo {
  clinicName?: string;
  tagline?: string;
  address?: string;
  phone?: string;
  email?: string;
  prescriptionFooter?: string;
}

export function downloadPrescriptionPdf(rx: any, clinic?: ClinicBrandingInfo | null) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const name = clinic?.clinicName || 'SREE PRIYA CLINIC';
  const tagline = clinic?.tagline || 'Traditional Ayurveda, Holistic Healing.';

  // Header Banner
  doc.setFillColor(22, 75, 54); // #164B36
  doc.rect(0, 0, 595, 86, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text(name, 40, 36);
  doc.setFontSize(10);
  doc.setTextColor(197, 164, 91); // #C5A45B
  doc.text(tagline, 40, 52);
  doc.setTextColor(248, 245, 236);
  doc.setFontSize(8.5);
  doc.text(
    `${clinic?.address || '108 Dhanvantari Road, Indiranagar, Bengaluru'} | ${clinic?.phone || '+91 80 4123 7890'}`,
    40,
    68
  );

  // Doctor & Rx Meta
  doc.setTextColor(29, 43, 36);
  doc.setFontSize(11);
  doc.text(`Prescription No: ${rx.prescriptionCode}`, 40, 112);
  doc.text(`Date: ${formatDate(rx.prescriptionDate)}`, 420, 112);

  doc.setFontSize(10);
  doc.text(
    `Doctor: ${rx.doctor?.fullName || 'Ayurvedic Physician'} (${rx.doctor?.qualification || 'BAMS'})`,
    40,
    130
  );
  if (rx.doctor?.registrationNumber) {
    doc.text(`Reg No: ${rx.doctor.registrationNumber}`, 420, 130);
  }

  // Patient Box
  doc.setFillColor(248, 245, 236);
  doc.roundedRect(40, 144, 515, 52, 6, 6, 'F');
  doc.setFontSize(10);
  doc.text(`Patient: ${rx.patient?.fullName || ''} (${rx.patient?.patientCode || ''})`, 52, 164);
  doc.text(`Age / Gender: ${rx.patient?.age || '-'} yrs / ${rx.patient?.gender || '-'}`, 350, 164);
  doc.text(`Diagnosis: ${rx.diagnosis || 'Ayurvedic Constitutional Care'}`, 52, 182);

  // Medicines Table
  autoTable(doc, {
    startY: 212,
    head: [['#', 'Medicine & Formulation', 'Dosage', 'Frequency', 'Duration', 'Route / Notes']],
    body: (rx.medicines || []).map((m: any, idx: number) => [
      idx + 1,
      `${m.medicineName}${m.ayurvedicFormulation ? `\n(${m.ayurvedicFormulation})` : ''}`,
      m.dosage,
      m.frequency,
      m.duration,
      `${m.route || 'Oral'}${m.instructions ? ` — ${m.instructions}` : ''}`,
    ]),
    headStyles: { fillColor: [22, 75, 54], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [29, 43, 36] },
    alternateRowStyles: { fillColor: [248, 245, 236] },
    margin: { left: 40, right: 40 },
  });

  let y = (doc as any).lastAutoTable.finalY + 24;
  doc.setFontSize(10);
  if (rx.dietaryRecommendations) {
    doc.setTextColor(22, 75, 54);
    doc.text('Dietary Advice (Pathya / Apathya):', 40, y);
    doc.setTextColor(50, 50, 50);
    doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(rx.dietaryRecommendations, 515);
    doc.text(lines, 40, y + 14);
    y += 18 + lines.length * 12;
  }

  if (rx.lifestyleInstructions) {
    doc.setFontSize(10);
    doc.setTextColor(22, 75, 54);
    doc.text('Lifestyle & Dinacharya Instructions:', 40, y);
    doc.setTextColor(50, 50, 50);
    doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(rx.lifestyleInstructions, 515);
    doc.text(lines, 40, y + 14);
    y += 18 + lines.length * 12;
  }

  if (rx.followUpDate) {
    doc.setFontSize(10);
    doc.setTextColor(128, 102, 74);
    doc.text(`Next Follow-up Date: ${formatDate(rx.followUpDate)}`, 40, y + 6);
    y += 24;
  }

  // Signature area
  const sigY = Math.max(y + 40, 720);
  doc.setDrawColor(197, 164, 91);
  doc.line(390, sigY, 555, sigY);
  doc.setFontSize(9.5);
  doc.setTextColor(29, 43, 36);
  doc.text(rx.doctor?.fullName || 'Authorized Physician', 395, sigY + 14);
  doc.setFontSize(8);
  doc.setTextColor(128, 102, 74);
  doc.text(
    clinic?.prescriptionFooter || 'Traditional Ayurveda, Holistic Healing.',
    40,
    795
  );

  doc.save(`${rx.prescriptionCode}.pdf`);
}

export function downloadInvoicePdf(inv: any, clinic?: ClinicBrandingInfo | null) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const name = clinic?.clinicName || 'SREE PRIYA CLINIC';

  doc.setFillColor(22, 75, 54);
  doc.rect(0, 0, 595, 82, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text(name, 40, 35);
  doc.setFontSize(10);
  doc.setTextColor(197, 164, 91);
  doc.text('TAX INVOICE & PAYMENT RECEIPT', 40, 52);
  doc.setTextColor(248, 245, 236);
  doc.setFontSize(8.5);
  doc.text(
    `${clinic?.address || '108 Dhanvantari Road, Indiranagar, Bengaluru'} | ${clinic?.phone || '+91 80 4123 7890'}`,
    40,
    67
  );

  doc.setTextColor(29, 43, 36);
  doc.setFontSize(11);
  doc.text(`Invoice Number: ${inv.invoiceNumber}`, 40, 108);
  doc.text(`Invoice Date: ${formatDate(inv.invoiceDate)}`, 400, 108);
  doc.setFontSize(10);
  doc.text(`Patient: ${inv.patient?.fullName || ''} (${inv.patient?.patientCode || ''})`, 40, 128);
  doc.text(`Phone: ${inv.patient?.phone || '-'}`, 400, 128);
  doc.text(`Status: ${inv.status}`, 40, 144);

  autoTable(doc, {
    startY: 162,
    head: [['Category', 'Description', 'Qty', 'Unit Price (INR)', 'Amount (INR)']],
    body: (inv.items || []).map((it: any) => [
      it.itemType,
      it.description,
      it.quantity,
      Number(it.unitPrice).toFixed(2),
      Number(it.totalPrice).toFixed(2),
    ]),
    headStyles: { fillColor: [22, 75, 54], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    margin: { left: 40, right: 40 },
  });

  const y = (doc as any).lastAutoTable.finalY + 20;
  doc.setFontSize(10);
  doc.text(`Subtotal: INR ${Number(inv.subtotal).toFixed(2)}`, 390, y);
  doc.text(`Discount: INR ${Number(inv.discount).toFixed(2)}`, 390, y + 16);
  doc.text(`Tax (${inv.taxPercent}%): INR ${Number(inv.taxAmount).toFixed(2)}`, 390, y + 32);
  doc.setFontSize(12);
  doc.setTextColor(22, 75, 54);
  doc.text(`Total Amount: INR ${Number(inv.totalAmount).toFixed(2)}`, 390, y + 52);
  doc.setFontSize(10);
  doc.setTextColor(29, 43, 36);
  doc.text(`Amount Paid: INR ${Number(inv.paidAmount).toFixed(2)}`, 390, y + 70);
  doc.text(`Balance Due: INR ${Number(inv.balanceAmount).toFixed(2)}`, 390, y + 86);

  if (inv.payments && inv.payments.length > 0) {
    autoTable(doc, {
      startY: y + 106,
      head: [['Receipt #', 'Date', 'Method', 'Amount (INR)', 'Reference']],
      body: inv.payments.map((p: any) => [
        p.receiptNumber,
        formatDate(p.paymentDate),
        p.paymentMethod,
        Number(p.amount).toFixed(2),
        p.transactionReference || '-',
      ]),
      headStyles: { fillColor: [128, 102, 74], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5 },
      margin: { left: 40, right: 40 },
    });
  }

  doc.save(`${inv.invoiceNumber}.pdf`);
}
