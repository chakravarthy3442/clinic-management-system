import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { AdminLayout } from '../../components/layouts/DashboardShell';
import { FilterPanel } from '../../components/ui/FilterPanel';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';

const REPORT_TYPES = [
  { id: 'daily-patients', label: 'Daily Patient Report' },
  { id: 'monthly-patients', label: 'Monthly Patient Report' },
  { id: 'appointments', label: 'Appointment Report' },
  { id: 'doctor-consultations', label: 'Doctor-wise Consultation Report' },
  { id: 'revenue', label: 'Revenue Report' },
  { id: 'payments', label: 'Payment Report' },
  { id: 'outstanding-payments', label: 'Outstanding Payment Report' },
  { id: 'treatments', label: 'Treatment Report' },
  { id: 'medicine-sales', label: 'Medicine Sales Report' },
  { id: 'inventory', label: 'Inventory Report' },
  { id: 'follow-ups', label: 'Follow-up Report' },
];

export const ReportsPage: React.FC = () => {
  const toast = useToast();
  const [reportType, setReportType] = useState('revenue');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [doctors, setDoctors] = useState<any[]>([]);
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<{ doctors: any[] }>('/doctors').then((r) => setDoctors(r.doctors)).catch(() => {});
  }, []);

  const buildQuery = useCallback(() => {
    const qs = new URLSearchParams();
    if (startDate) qs.set('startDate', startDate);
    if (endDate) qs.set('endDate', endDate);
    if (doctorId) qs.set('doctorId', doctorId);
    if (paymentMethod) qs.set('paymentMethod', paymentMethod);
    return qs.toString();
  }, [startDate, endDate, doctorId, paymentMethod]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = buildQuery();
      const res = await api.get<{ report: any }>(`/reports/${reportType}${q ? `?${q}` : ''}`);
      setReport(res.report);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load report.');
    } finally {
      setLoading(false);
    }
  }, [reportType, buildQuery, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const exportUrl = (fmt: 'excel' | 'pdf') => {
    const q = buildQuery();
    return `/api/reports/${reportType}/export/${fmt}${q ? `?${q}` : ''}`;
  };

  return (
    <AdminLayout pageTitle="Reports & Analytics">
      <div className="space-y-5">
        {/* Report Selector Pills */}
        <div className="flex flex-wrap gap-2 no-print">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.id}
              type="button"
              onClick={() => setReportType(rt.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                reportType === rt.id
                  ? 'bg-[#164B36] text-white'
                  : 'bg-white text-[#80664A] border border-[#E5DEC9] hover:text-[#164B36]'
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>

        {/* Filter & Export Controls */}
        <FilterPanel className="no-print justify-between">
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#80664A] mb-1">From Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-3 py-1.5 border border-[#E5DEC9] rounded-xl text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#80664A] mb-1">To Date</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-3 py-1.5 border border-[#E5DEC9] rounded-xl text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#80664A] mb-1">Doctor</label>
              <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="px-3 py-1.5 bg-white border border-[#E5DEC9] rounded-xl text-xs">
                <option value="">All Doctors</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>{d.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#80664A] mb-1">Payment Method</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="px-3 py-1.5 bg-white border border-[#E5DEC9] rounded-xl text-xs">
                <option value="">All Methods</option>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={exportUrl('excel')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-800 text-white text-xs font-semibold"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Export Excel
            </a>
            <a
              href={exportUrl('pdf')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#164B36] text-white text-xs font-semibold"
            >
              <Download className="w-4 h-4" />
              Export PDF
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5DEC9] bg-white text-[#164B36] text-xs font-semibold"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
          </div>
        </FilterPanel>

        {loading || !report ? (
          <LoadingSkeleton />
        ) : (
          <div className="bg-white rounded-2xl border border-[#E5DEC9] p-6 shadow-sm space-y-4 print-container">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0ECE0] pb-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#164B36]">{report.title}</h2>
                <p className="text-xs text-[#80664A]">Sree Priya Clinic • Live Database Report</p>
              </div>
              {report.summary && (
                <div className="flex flex-wrap gap-3">
                  {Object.entries(report.summary).map(([k, v]) => (
                    <div key={k} className="px-3.5 py-2 rounded-xl bg-[#F8F5EC] border border-[#E5DEC9] text-xs">
                      <span className="text-[#80664A]">{k}: </span>
                      <strong className="text-[#164B36]">{String(v)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8F5EC] border-b border-[#E5DEC9]">
                    {report.columns.map((c: string) => (
                      <th key={c} className="px-3 py-2.5 text-xs font-bold uppercase text-[#80664A]">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE0]">
                  {report.rows.length === 0 ? (
                    <tr>
                      <td colSpan={report.columns.length} className="py-8 text-center text-sm text-[#80664A]">
                        No records match the selected filter criteria.
                      </td>
                    </tr>
                  ) : (
                    report.rows.map((row: Array<string | number>, idx: number) => (
                      <tr key={idx} className="hover:bg-[#F8F5EC]/60">
                        {row.map((cell, ci) => (
                          <td key={ci} className="px-3 py-2.5 text-sm">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};
