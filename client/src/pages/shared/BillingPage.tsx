import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, Download, Eye, Plus, Receipt } from 'lucide-react';
import { AdminLayout, ReceptionistLayout } from '../../components/layouts/DashboardShell';
import { InvoiceTemplate } from '../../components/shared/InvoiceTemplate';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SearchBar } from '../../components/ui/SearchBar';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDate, formatINR } from '../../lib/format';
import { downloadInvoicePdf } from '../../lib/pdf';

export const BillingPage: React.FC<{ defaultTab?: 'invoices' | 'payments' | 'medicine-sales' }> = ({
  defaultTab = 'invoices',
}) => {
  const { user, clinic, lastRealtimeEvent } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<'invoices' | 'payments' | 'medicine-sales'>(defaultTab);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [medicines, setMedicines] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(defaultTab === 'medicine-sales');
  const [viewingInvoice, setViewingInvoice] = useState<any>(null);
  const [payingInvoice, setPayingInvoice] = useState<any>(null);

  // Create invoice state
  const [patientId, setPatientId] = useState('');
  const [consultationFee, setConsultationFee] = useState(defaultTab === 'medicine-sales' ? 0 : 600);
  const [treatmentCharges, setTreatmentCharges] = useState(0);
  const [medicineCharges, setMedicineCharges] = useState(0);
  const [otherCharges, setOtherCharges] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [taxPercent, setTaxPercent] = useState(0);
  const [amountPaidNow, setAmountPaidNow] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [transactionReference, setTransactionReference] = useState('');
  const [selectedMedId, setSelectedMedId] = useState('');
  const [selectedMedQty, setSelectedMedQty] = useState(1);
  const [medLines, setMedLines] = useState<
    Array<{ medicineId: string; description: string; quantity: number; unitPrice: number }>
  >([]);

  // Payment modal state
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState('CASH');
  const [payRef, setPayRef] = useState('');

  const Layout = user?.role === 'ADMIN' ? AdminLayout : ReceptionistLayout;

  const load = useCallback(async () => {
    try {
      const [invRes, payRes, patRes, medRes] = await Promise.all([
        api.get<{ invoices: any[] }>(`/billing/invoices?search=${encodeURIComponent(search)}`),
        api.get<{ payments: any[] }>('/billing/payments'),
        api.get<{ patients: any[] }>('/patients?limit=100'),
        api.get<{ medicines: any[] }>('/inventory/medicines'),
      ]);
      setInvoices(invRes.invoices);
      setPayments(payRes.payments);
      setPatients(patRes.patients);
      setMedicines(medRes.medicines);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load billing data.');
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (lastRealtimeEvent) load();
  }, [lastRealtimeEvent, load]);

  const addMedicineLine = () => {
    const med = medicines.find((m) => m.id === selectedMedId);
    if (!med) return;
    if (med.totalAvailable < selectedMedQty) {
      toast.error(`Only ${med.totalAvailable} available in stock for ${med.name}.`);
      return;
    }
    setMedLines((prev) => [
      ...prev,
      {
        medicineId: med.id,
        description: med.name,
        quantity: selectedMedQty,
        unitPrice: med.defaultSellingPrice || 0,
      },
    ]);
    setSelectedMedId('');
    setSelectedMedQty(1);
  };

  const medItemsTotal = medLines.reduce((s, m) => s + m.quantity * m.unitPrice, 0);
  const computedSubtotal =
    Number(consultationFee) +
    Number(treatmentCharges) +
    Number(medicineCharges) +
    Number(otherCharges) +
    medItemsTotal;
  const taxable = Math.max(0, computedSubtotal - Number(discount));
  const computedTax = (taxable * Number(taxPercent)) / 100;
  const computedTotal = Number((taxable + computedTax).toFixed(2));

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) {
      toast.error('Please select a patient.');
      return;
    }
    const items: any[] = [];
    if (Number(consultationFee) > 0) {
      items.push({
        itemType: 'CONSULTATION',
        description: 'Ayurvedic Consultation Fee',
        quantity: 1,
        unitPrice: Number(consultationFee),
      });
    }
    if (Number(treatmentCharges) > 0) {
      items.push({
        itemType: 'TREATMENT',
        description: 'Ayurvedic Therapy Charges',
        quantity: 1,
        unitPrice: Number(treatmentCharges),
      });
    }
    if (Number(medicineCharges) > 0) {
      items.push({
        itemType: 'MEDICINE',
        description: 'Ayurvedic Medicines',
        quantity: 1,
        unitPrice: Number(medicineCharges),
      });
    }
    for (const ml of medLines) {
      items.push({
        itemType: 'MEDICINE',
        description: ml.description,
        quantity: ml.quantity,
        unitPrice: ml.unitPrice,
        medicineId: ml.medicineId,
      });
    }
    if (Number(otherCharges) > 0) {
      items.push({
        itemType: 'OTHER',
        description: 'Other Clinic Charges',
        quantity: 1,
        unitPrice: Number(otherCharges),
      });
    }

    if (items.length === 0) {
      toast.error('Please add at least one charge or medicine item.');
      return;
    }

    try {
      const res = await api.post<{ invoice: any }>('/billing/invoices', {
        patientId,
        discount: Number(discount),
        taxPercent: Number(taxPercent),
        items,
        amountPaidNow: Number(amountPaidNow),
        paymentMethod,
        transactionReference: transactionReference || null,
      });
      toast.success(`Invoice ${res.invoice.invoiceNumber} generated.`);
      setCreateOpen(false);
      setMedLines([]);
      setAmountPaidNow(0);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to create invoice.');
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice) return;
    try {
      await api.post(`/billing/invoices/${payingInvoice.id}/payments`, {
        amount: Number(payAmount),
        paymentMethod: payMethod,
        transactionReference: payRef || null,
      });
      toast.success('Payment recorded and receipt generated.');
      setPayingInvoice(null);
      setPayRef('');
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Payment failed.');
    }
  };

  const invoiceColumns: Column<any>[] = [
    {
      key: 'num',
      header: 'Invoice #',
      render: (i) => <span className="font-bold text-[#164B36]">{i.invoiceNumber}</span>,
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (i) => (
        <div>
          <div className="font-semibold">{i.patient.fullName}</div>
          <div className="text-xs text-[#80664A]">{i.patient.patientCode}</div>
        </div>
      ),
    },
    { key: 'date', header: 'Date', render: (i) => formatDate(i.invoiceDate) },
    { key: 'total', header: 'Total', render: (i) => formatINR(i.totalAmount) },
    { key: 'paid', header: 'Paid', render: (i) => <span className="text-emerald-700 font-semibold">{formatINR(i.paidAmount)}</span> },
    { key: 'bal', header: 'Balance Due', render: (i) => <span className="text-red-700 font-semibold">{formatINR(i.balanceAmount)}</span> },
    { key: 'status', header: 'Status', render: (i) => <StatusBadge status={i.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (i) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewingInvoice(i)}
            className="p-1.5 rounded-lg bg-[#F8F5EC] text-[#164B36]"
            title="View & Print"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => downloadInvoicePdf(i, clinic)}
            className="p-1.5 rounded-lg bg-[#F8F5EC] text-[#80664A]"
            title="Download PDF"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          {i.balanceAmount > 0 && (
            <button
              type="button"
              onClick={() => {
                setPayingInvoice(i);
                setPayAmount(i.balanceAmount);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
            >
              <CreditCard className="w-3.5 h-3.5" />
              Pay
            </button>
          )}
        </div>
      ),
    },
  ];

  const paymentColumns: Column<any>[] = [
    { key: 'rcpt', header: 'Receipt #', render: (p) => <span className="font-bold text-[#164B36]">{p.receiptNumber}</span> },
    { key: 'inv', header: 'Invoice #', render: (p) => p.invoice.invoiceNumber },
    { key: 'pat', header: 'Patient', render: (p) => `${p.patient.fullName} (${p.patient.patientCode})` },
    { key: 'date', header: 'Date', render: (p) => formatDate(p.paymentDate) },
    { key: 'method', header: 'Method', render: (p) => p.paymentMethod },
    { key: 'amount', header: 'Amount', render: (p) => <span className="font-bold text-emerald-700">{formatINR(p.amount)}</span> },
  ];

  return (
    <Layout pageTitle={tab === 'payments' ? 'Payment History' : tab === 'medicine-sales' ? 'Medicine Sales & Billing' : 'Billing & Payments'}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-white border border-[#E5DEC9] p-1">
            <button
              type="button"
              onClick={() => setTab('invoices')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                tab === 'invoices' ? 'bg-[#164B36] text-white' : 'text-[#80664A]'
              }`}
            >
              Invoices
            </button>
            <button
              type="button"
              onClick={() => setTab('payments')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                tab === 'payments' ? 'bg-[#164B36] text-white' : 'text-[#80664A]'
              }`}
            >
              Payment History
            </button>
          </div>

          <div className="flex items-center gap-3">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search invoice # or patient..."
              className="w-64"
            />
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4 text-[#C5A45B]" />
              Generate Invoice
            </button>
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton />
        ) : tab === 'payments' ? (
          <DataTable columns={paymentColumns} data={payments} keyExtractor={(p) => p.id} />
        ) : (
          <DataTable columns={invoiceColumns} data={invoices} keyExtractor={(i) => i.id} />
        )}
      </div>

      {/* Create Invoice Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Generate Clinic Invoice"
        subtitle="Consultation, Treatment & Medicine Billing (INR ₹)"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleCreateInvoice} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Patient *</label>
              <select
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
              >
                <option value="">Select patient...</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} ({p.patientCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                Consultation Fee (₹)
              </label>
              <input
                type="number"
                min={0}
                value={consultationFee}
                onChange={(e) => setConsultationFee(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                Treatment Charges (₹)
              </label>
              <input
                type="number"
                min={0}
                value={treatmentCharges}
                onChange={(e) => setTreatmentCharges(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                Manual Medicine Charges (₹)
              </label>
              <input
                type="number"
                min={0}
                value={medicineCharges}
                onChange={(e) => setMedicineCharges(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
          </div>

          {/* Dispense Inventory Medicines */}
          <div className="p-4 rounded-2xl bg-[#F8F5EC] border border-[#E5DEC9] space-y-3">
            <div className="text-xs font-bold uppercase text-[#164B36]">
              Dispense Medicines from Pharmacy Inventory (Auto-deducts Stock)
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={selectedMedId}
                onChange={(e) => setSelectedMedId(e.target.value)}
                className="flex-1 min-w-[200px] px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-xs"
              >
                <option value="">Select medicine...</option>
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — ₹{m.defaultSellingPrice} (Stock: {m.totalAvailable})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={selectedMedQty}
                onChange={(e) => setSelectedMedQty(Number(e.target.value))}
                className="w-20 px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-xs"
              />
              <button
                type="button"
                onClick={addMedicineLine}
                className="px-3.5 py-2 rounded-xl bg-[#164B36] text-white text-xs font-semibold"
              >
                Add Item
              </button>
            </div>
            {medLines.length > 0 && (
              <div className="space-y-1 text-xs">
                {medLines.map((ml, idx) => (
                  <div key={idx} className="flex justify-between bg-white px-3 py-1.5 rounded-lg border border-[#E5DEC9]">
                    <span>{ml.description} × {ml.quantity}</span>
                    <span className="font-bold">{formatINR(ml.quantity * ml.unitPrice)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Other Charges (₹)</label>
              <input
                type="number"
                min={0}
                value={otherCharges}
                onChange={(e) => setOtherCharges(Number(e.target.value))}
                className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Discount (₹)</label>
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(Number(e.target.value))}
                className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Tax (%)</label>
              <input
                type="number"
                min={0}
                value={taxPercent}
                onChange={(e) => setTaxPercent(Number(e.target.value))}
                className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#164B36] text-white flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-[#C5A45B] uppercase font-bold">Total Invoice Amount</div>
              <div className="text-2xl font-bold">{formatINR(computedTotal)}</div>
            </div>
            <div className="flex flex-wrap gap-3 items-center">
              <div>
                <label className="block text-[10px] uppercase text-[#C5A45B]">Collect Now (₹)</label>
                <input
                  type="number"
                  min={0}
                  max={computedTotal}
                  value={amountPaidNow}
                  onChange={(e) => setAmountPaidNow(Number(e.target.value))}
                  className="w-32 px-3 py-1.5 rounded-lg text-[#1D2B24] text-sm font-bold bg-white"
                />
              </div>
              <button
                type="button"
                onClick={() => setAmountPaidNow(computedTotal)}
                className="px-2.5 py-1.5 rounded-lg bg-[#C5A45B] text-[#164B36] text-xs font-bold mt-3"
              >
                Full Pay
              </button>
              <div>
                <label className="block text-[10px] uppercase text-[#C5A45B]">Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="px-3 py-1.5 rounded-lg text-[#1D2B24] text-sm bg-white"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold"
            >
              <Receipt className="w-4 h-4 text-[#C5A45B]" />
              Save Invoice
            </button>
          </div>
        </form>
      </Modal>

      {/* View Invoice Modal */}
      <Modal
        open={Boolean(viewingInvoice)}
        onClose={() => setViewingInvoice(null)}
        title="Invoice Preview"
        maxWidth="max-w-3xl"
      >
        {viewingInvoice && <InvoiceTemplate invoice={viewingInvoice} />}
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payingInvoice)}
        onClose={() => setPayingInvoice(null)}
        title="Record Payment"
        subtitle={payingInvoice ? `${payingInvoice.invoiceNumber} — Balance: ${formatINR(payingInvoice.balanceAmount)}` : ''}
        maxWidth="max-w-md"
      >
        {payingInvoice && (
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Amount (₹)</label>
              <input
                type="number"
                required
                min={1}
                max={payingInvoice.balanceAmount}
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Payment Method</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Reference (Optional)</label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="UPI / Card transaction ID"
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold"
              >
                Confirm Payment
              </button>
            </div>
          </form>
        )}
      </Modal>
    </Layout>
  );
};
