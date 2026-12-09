import React from 'react';
import { Download, Printer } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatINR } from '../../lib/format';
import { downloadInvoicePdf } from '../../lib/pdf';
import { ClinicLogo } from '../ClinicLogo';
import { StatusBadge } from '../ui/StatusBadge';

export const InvoiceTemplate: React.FC<{ invoice: any }> = ({ invoice }) => {
  const { clinic } = useAuth();

  return (
    <div className="bg-white rounded-2xl border border-[#E5DEC9] p-6 print-container space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5DEC9] pb-4">
        <ClinicLogo size={44} subtitle={clinic?.tagline} />
        <div className="text-right">
          <div className="text-xs font-bold uppercase tracking-wider text-[#80664A]">
            Clinic Invoice
          </div>
          <div className="text-lg font-bold text-[#164B36]">{invoice.invoiceNumber}</div>
          <div className="text-xs text-[#5B6B62]">Date: {formatDate(invoice.invoiceDate)}</div>
          <div className="mt-1">
            <StatusBadge status={invoice.status} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8F5EC] rounded-xl p-4 text-sm">
        <div>
          <div className="text-xs font-bold uppercase text-[#80664A]">Billed To</div>
          <div className="font-bold text-[#164B36] mt-0.5">{invoice.patient?.fullName}</div>
          <div className="text-xs text-[#5B6B62]">Patient ID: {invoice.patient?.patientCode}</div>
          <div className="text-xs text-[#5B6B62]">Phone: {invoice.patient?.phone}</div>
        </div>
        <div className="sm:text-right">
          <div className="text-xs font-bold uppercase text-[#80664A]">Clinic Contact</div>
          <div className="text-xs text-[#5B6B62] mt-0.5">{clinic?.address}</div>
          <div className="text-xs text-[#5B6B62]">{clinic?.phone}</div>
        </div>
      </div>

      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="border-b border-[#E5DEC9] text-xs uppercase text-[#80664A]">
            <th className="py-2 text-left">Type</th>
            <th className="py-2 text-left">Description</th>
            <th className="py-2 text-right">Qty</th>
            <th className="py-2 text-right">Unit Price</th>
            <th className="py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F0ECE0]">
          {(invoice.items || []).map((item: any) => (
            <tr key={item.id}>
              <td className="py-2.5 text-xs font-semibold text-[#80664A]">{item.itemType}</td>
              <td className="py-2.5">{item.description}</td>
              <td className="py-2.5 text-right">{item.quantity}</td>
              <td className="py-2.5 text-right">{formatINR(item.unitPrice)}</td>
              <td className="py-2.5 text-right font-semibold">{formatINR(item.totalPrice)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-col sm:flex-row justify-between gap-6 border-t border-[#E5DEC9] pt-4">
        <div className="flex-1">
          {invoice.payments?.length > 0 && (
            <div>
              <h5 className="text-xs font-bold uppercase text-[#80664A] mb-2">Payment History</h5>
              <div className="space-y-1.5">
                {invoice.payments.map((p: any) => (
                  <div key={p.id} className="text-xs flex justify-between bg-[#F8F5EC] px-3 py-1.5 rounded-lg">
                    <span>
                      {p.receiptNumber} • {p.paymentMethod} ({formatDate(p.paymentDate)})
                    </span>
                    <span className="font-bold text-[#164B36]">{formatINR(p.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="w-full sm:w-64 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-[#5B6B62]">Subtotal</span>
            <span>{formatINR(invoice.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5B6B62]">Discount</span>
            <span>- {formatINR(invoice.discount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5B6B62]">Tax ({invoice.taxPercent}%)</span>
            <span>{formatINR(invoice.taxAmount)}</span>
          </div>
          <div className="flex justify-between font-bold text-base text-[#164B36] border-t border-[#E5DEC9] pt-2">
            <span>Total Amount</span>
            <span>{formatINR(invoice.totalAmount)}</span>
          </div>
          <div className="flex justify-between text-emerald-700 font-semibold">
            <span>Amount Paid</span>
            <span>{formatINR(invoice.paidAmount)}</span>
          </div>
          <div className="flex justify-between text-red-700 font-bold">
            <span>Balance Due</span>
            <span>{formatINR(invoice.balanceAmount)}</span>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-2 no-print">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm font-semibold text-[#164B36] hover:bg-[#F8F5EC]"
        >
          <Printer className="w-4 h-4" />
          Print Invoice
        </button>
        <button
          type="button"
          onClick={() => downloadInvoicePdf(invoice, clinic)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-sm font-semibold"
        >
          <Download className="w-4 h-4" />
          Download PDF
        </button>
      </div>
    </div>
  );
};
