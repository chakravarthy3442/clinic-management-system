import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Edit3, Eye, Plus, Printer } from 'lucide-react';
import { DoctorLayout } from '../../components/layouts/DashboardShell';
import { PrescriptionEditor } from '../../components/shared/PrescriptionEditor';
import { ClinicLogo } from '../../components/ClinicLogo';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { downloadPrescriptionPdf } from '../../lib/pdf';

export const DoctorPrescriptionsPage: React.FC = () => {
  const { clinic } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const initialPatientId = searchParams.get('patientId') || undefined;
  const initialConsultationId = searchParams.get('consultationId') || undefined;
  const initialDiagnosis = searchParams.get('diagnosis') || undefined;

  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [medicines, setMedicines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [editorOpen, setEditorOpen] = useState(Boolean(initialPatientId));
  const [editingRx, setEditingRx] = useState<any>(null);
  const [previewRx, setPreviewRx] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const [rxRes, patRes, medRes] = await Promise.all([
        api.get<{ prescriptions: any[] }>('/prescriptions'),
        api.get<{ patients: any[] }>('/patients?limit=100'),
        api.get<{ medicines: any[] }>('/inventory/medicines'),
      ]);
      setPrescriptions(rxRes.prescriptions);
      setPatients(patRes.patients);
      setMedicines(medRes.medicines);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load prescriptions.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const columns: Column<any>[] = [
    { key: 'code', header: 'Prescription ID', render: (r) => <span className="font-bold text-[#164B36]">{r.prescriptionCode}</span> },
    {
      key: 'patient',
      header: 'Patient',
      render: (r) => (
        <div>
          <div className="font-semibold">{r.patient.fullName}</div>
          <div className="text-xs text-[#80664A]">{r.patient.patientCode}</div>
        </div>
      ),
    },
    { key: 'date', header: 'Date', render: (r) => formatDate(r.prescriptionDate) },
    { key: 'diag', header: 'Diagnosis', render: (r) => r.diagnosis || '—' },
    { key: 'meds', header: 'Medicines', render: (r) => `${r.medicines.length} medicine(s)` },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPreviewRx(r)}
            className="p-1.5 rounded-lg bg-[#F8F5EC] text-[#164B36]"
            title="Print / Preview"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => downloadPrescriptionPdf(r, clinic)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </button>
          {r.status === 'DRAFT' && (
            <button
              type="button"
              onClick={() => {
                setEditingRx(r);
                setEditorOpen(true);
              }}
              className="p-1.5 rounded-lg border border-[#E5DEC9] text-[#80664A]"
              title="Edit Draft"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DoctorLayout pageTitle="Ayurvedic Prescriptions">
      <div className="space-y-5">
        <div className="flex justify-between items-center">
          <p className="text-sm text-[#80664A]">
            Create, finalize, print, and download branded Ayurvedic prescriptions.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingRx(null);
              setEditorOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4 text-[#C5A45B]" />
            New Prescription
          </button>
        </div>

        {loading ? (
          <LoadingSkeleton />
        ) : (
          <DataTable columns={columns} data={prescriptions} keyExtractor={(r) => r.id} />
        )}
      </div>

      <Modal
        open={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setEditingRx(null);
        }}
        title={editingRx ? `Edit Draft — ${editingRx.prescriptionCode}` : 'Ayurvedic Prescription Editor'}
        maxWidth="max-w-4xl"
      >
        <PrescriptionEditor
          patients={patients}
          inventoryMedicines={medicines}
          initialPatientId={initialPatientId}
          initialConsultationId={initialConsultationId}
          initialDiagnosis={initialDiagnosis}
          editingPrescription={editingRx}
          onSaved={() => {
            setEditorOpen(false);
            setEditingRx(null);
            load();
          }}
        />
      </Modal>

      <Modal
        open={Boolean(previewRx)}
        onClose={() => setPreviewRx(null)}
        title="Prescription Preview"
        maxWidth="max-w-3xl"
      >
        {previewRx && (
          <div className="space-y-5 print-container">
            <div className="flex flex-wrap justify-between items-start gap-4 border-b border-[#E5DEC9] pb-4">
              <ClinicLogo size={42} subtitle={clinic?.tagline} />
              <div className="text-right text-xs">
                <div className="font-bold text-sm text-[#164B36]">{previewRx.doctor?.fullName}</div>
                <div>{previewRx.doctor?.qualification}</div>
                {previewRx.doctor?.registrationNumber && (
                  <div>Reg: {previewRx.doctor.registrationNumber}</div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-[#F8F5EC] p-4 rounded-xl text-xs">
              <div><strong>Patient:</strong> {previewRx.patient.fullName} ({previewRx.patient.patientCode})</div>
              <div><strong>Date:</strong> {formatDate(previewRx.prescriptionDate)}</div>
              <div><strong>Age / Gender:</strong> {previewRx.patient.age} yrs / {previewRx.patient.gender}</div>
              <div><strong>Diagnosis:</strong> {previewRx.diagnosis || '—'}</div>
            </div>

            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E5DEC9] text-left uppercase text-[#80664A]">
                  <th className="py-2">Medicine</th>
                  <th className="py-2">Dosage</th>
                  <th className="py-2">Frequency</th>
                  <th className="py-2">Duration</th>
                  <th className="py-2">Route</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE0]">
                {previewRx.medicines.map((m: any) => (
                  <tr key={m.id}>
                    <td className="py-2.5 font-semibold text-[#164B36]">{m.medicineName}</td>
                    <td className="py-2.5">{m.dosage}</td>
                    <td className="py-2.5">{m.frequency}</td>
                    <td className="py-2.5">{m.duration}</td>
                    <td className="py-2.5">{m.route}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {previewRx.dietaryRecommendations && (
              <p className="text-xs"><strong>Dietary Advice:</strong> {previewRx.dietaryRecommendations}</p>
            )}
            {previewRx.lifestyleInstructions && (
              <p className="text-xs"><strong>Lifestyle Advice:</strong> {previewRx.lifestyleInstructions}</p>
            )}

            <div className="pt-8 flex justify-between items-end">
              <div className="text-[11px] text-[#80664A]">{clinic?.prescriptionFooter}</div>
              <div className="text-center border-t border-[#C5A45B] pt-1 px-6 text-xs font-semibold text-[#164B36]">
                {previewRx.doctor?.fullName}
              </div>
            </div>

            <div className="flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E5DEC9] text-xs font-semibold"
              >
                <Printer className="w-4 h-4" />
                Print
              </button>
              <button
                type="button"
                onClick={() => downloadPrescriptionPdf(previewRx, clinic)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#164B36] text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                Download PDF
              </button>
            </div>
          </div>
        )}
      </Modal>
    </DoctorLayout>
  );
};
