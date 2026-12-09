import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { AdminLayout } from '../../components/layouts/DashboardShell';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { downloadPrescriptionPdf } from '../../lib/pdf';

export const AdminClinicalOversightPage: React.FC<{ mode: 'consultations' | 'prescriptions' }> = ({
  mode,
}) => {
  const { clinic } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const endpoint = mode === 'consultations' ? '/consultations' : '/prescriptions';
    api
      .get<any>(endpoint)
      .then((res) => setItems(mode === 'consultations' ? res.consultations : res.prescriptions))
      .finally(() => setLoading(false));
  }, [mode]);

  const consultCols: Column<any>[] = [
    { key: 'code', header: 'Consultation ID', render: (c) => <span className="font-bold text-[#164B36]">{c.consultationCode}</span> },
    { key: 'patient', header: 'Patient', render: (c) => `${c.patient.fullName} (${c.patient.patientCode})` },
    { key: 'doctor', header: 'Doctor', render: (c) => c.doctor.fullName },
    { key: 'date', header: 'Date', render: (c) => formatDate(c.consultationDate) },
    { key: 'diag', header: 'Diagnosis', render: (c) => c.diagnosis || '—' },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.status} /> },
  ];

  const rxCols: Column<any>[] = [
    { key: 'code', header: 'Prescription ID', render: (r) => <span className="font-bold text-[#164B36]">{r.prescriptionCode}</span> },
    { key: 'patient', header: 'Patient', render: (r) => `${r.patient.fullName} (${r.patient.patientCode})` },
    { key: 'doctor', header: 'Doctor', render: (r) => r.doctor.fullName },
    { key: 'date', header: 'Date', render: (r) => formatDate(r.prescriptionDate) },
    { key: 'meds', header: 'Medicines', render: (r) => `${r.medicines?.length ?? 0} item(s)` },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'pdf',
      header: 'PDF',
      render: (r) => (
        <button
          type="button"
          onClick={() => downloadPrescriptionPdf(r, clinic)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
        >
          <Download className="w-3.5 h-3.5" />
          PDF
        </button>
      ),
    },
  ];

  return (
    <AdminLayout pageTitle={mode === 'consultations' ? 'Consultations Overview' : 'Prescriptions Overview'}>
      {loading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          columns={mode === 'consultations' ? consultCols : rxCols}
          data={items}
          keyExtractor={(x) => x.id}
        />
      )}
    </AdminLayout>
  );
};
