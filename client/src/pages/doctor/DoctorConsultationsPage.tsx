import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Edit3, Eye, FilePlus2, Pill, Printer } from 'lucide-react';
import { DoctorLayout } from '../../components/layouts/DashboardShell';
import { ConsultationForm } from '../../components/shared/ConsultationForm';
import { PatientProfileView } from '../../components/shared/PatientProfileView';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDate } from '../../lib/format';

export const DoctorConsultationsPage: React.FC<{ mode?: 'consultations' | 'history' | 'medical-history' }> = ({
  mode = 'consultations',
}) => {
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialPatientId = searchParams.get('patientId') || undefined;
  const initialAppointmentId = searchParams.get('appointmentId') || undefined;

  const [consultations, setConsultations] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(Boolean(initialPatientId));
  const [editingConsult, setEditingConsult] = useState<any>(null);
  const [viewingConsult, setViewingConsult] = useState<any>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string>(initialPatientId || '');

  const load = useCallback(async () => {
    try {
      const [cRes, pRes] = await Promise.all([
        api.get<{ consultations: any[] }>('/consultations'),
        api.get<{ patients: any[] }>('/patients?limit=100'),
      ]);
      setConsultations(cRes.consultations);
      setPatients(pRes.patients);
      if (!selectedPatientId && pRes.patients.length > 0) {
        setSelectedPatientId(pRes.patients[0].id);
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load consultations.');
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const columns: Column<any>[] = [
    {
      key: 'code',
      header: 'Consultation ID',
      render: (c) => <span className="font-bold text-[#164B36]">{c.consultationCode}</span>,
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (c) => (
        <div>
          <div className="font-semibold">{c.patient.fullName}</div>
          <div className="text-xs text-[#80664A]">{c.patient.patientCode}</div>
        </div>
      ),
    },
    { key: 'date', header: 'Date', render: (c) => formatDate(c.consultationDate) },
    { key: 'complaints', header: 'Chief Complaints', render: (c) => <span className="line-clamp-1 max-w-xs">{c.chiefComplaints}</span> },
    { key: 'diagnosis', header: 'Diagnosis', render: (c) => c.diagnosis || '—' },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (c) => (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setViewingConsult(c)}
            className="p-1.5 rounded-lg bg-[#F8F5EC] text-[#164B36]"
            title="View & Print Summary"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          {c.status === 'DRAFT' && (
            <button
              type="button"
              onClick={() => {
                setEditingConsult(c);
                setFormOpen(true);
              }}
              className="p-1.5 rounded-lg border border-[#E5DEC9] text-[#80664A]"
              title="Edit Draft"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              navigate(
                `/doctor/prescriptions?patientId=${c.patientId}&consultationId=${c.id}&diagnosis=${encodeURIComponent(c.diagnosis || '')}`
              )
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
          >
            <Pill className="w-3.5 h-3.5 text-[#C5A45B]" />
            Prescribe
          </button>
        </div>
      ),
    },
  ];

  const pageTitle =
    mode === 'medical-history'
      ? 'Patient Medical History'
      : mode === 'history'
        ? 'Consultation History'
        : 'Doctor Consultations';

  return (
    <DoctorLayout pageTitle={pageTitle}>
      {mode === 'medical-history' ? (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-[#E5DEC9] p-4 flex flex-wrap items-center gap-3">
            <label className="text-xs font-bold uppercase text-[#80664A]">Select Patient:</label>
            <select
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="px-4 py-2 bg-[#F8F5EC] border border-[#E5DEC9] rounded-xl text-sm font-medium min-w-[280px]"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.patientCode})
                </option>
              ))}
            </select>
          </div>
          {selectedPatientId && (
            <PatientProfileView
              patientId={selectedPatientId}
              onStartConsultation={(p) => {
                setEditingConsult(null);
                setSelectedPatientId(p.id);
                setFormOpen(true);
              }}
            />
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex justify-between items-center">
            <p className="text-sm text-[#80664A]">
              Record Prakriti, Dosha balance, clinical diagnosis, dietary & lifestyle guidance.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingConsult(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-xs font-semibold"
            >
              <FilePlus2 className="w-4 h-4 text-[#C5A45B]" />
              New Consultation
            </button>
          </div>

          {loading ? (
            <LoadingSkeleton />
          ) : (
            <DataTable columns={columns} data={consultations} keyExtractor={(c) => c.id} />
          )}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingConsult(null);
        }}
        title={editingConsult ? `Edit Draft — ${editingConsult.consultationCode}` : 'Ayurvedic Clinical Consultation'}
        maxWidth="max-w-4xl"
      >
        <ConsultationForm
          patients={patients}
          initialPatientId={initialPatientId || selectedPatientId}
          initialAppointmentId={initialAppointmentId}
          editingConsultation={editingConsult}
          onSaved={() => {
            setFormOpen(false);
            setEditingConsult(null);
            load();
          }}
        />
      </Modal>

      <Modal
        open={Boolean(viewingConsult)}
        onClose={() => setViewingConsult(null)}
        title={`Consultation Summary — ${viewingConsult?.consultationCode || ''}`}
        maxWidth="max-w-2xl"
      >
        {viewingConsult && (
          <div className="space-y-3 text-sm print-container">
            <div className="flex justify-between border-b border-[#E5DEC9] pb-3">
              <div>
                <div className="font-bold text-[#164B36]">{viewingConsult.patient.fullName}</div>
                <div className="text-xs text-[#80664A]">{viewingConsult.patient.patientCode}</div>
              </div>
              <div className="text-right text-xs text-[#5B6B62]">
                <div>Date: {formatDate(viewingConsult.consultationDate)}</div>
                <StatusBadge status={viewingConsult.status} />
              </div>
            </div>
            <p><strong>Chief Complaints:</strong> {viewingConsult.chiefComplaints}</p>
            <p><strong>Symptoms:</strong> {viewingConsult.symptoms}</p>
            <p><strong>Prakriti:</strong> {viewingConsult.prakritiAssessment || '—'} (V: {viewingConsult.vataAssessment || '-'}, P: {viewingConsult.pittaAssessment || '-'}, K: {viewingConsult.kaphaAssessment || '-'})</p>
            <p><strong>Diagnosis:</strong> {viewingConsult.diagnosis || '—'}</p>
            <p><strong>Clinical Notes:</strong> {viewingConsult.clinicalNotes || '—'}</p>
            <p><strong>Dietary Advice:</strong> {viewingConsult.dietaryAdvice || '—'}</p>
            <p><strong>Lifestyle Advice:</strong> {viewingConsult.lifestyleRecommendations || '—'}</p>
            <div className="flex justify-end gap-2 pt-3 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E5DEC9] text-xs font-semibold"
              >
                <Printer className="w-4 h-4" />
                Print Summary
              </button>
            </div>
          </div>
        )}
      </Modal>
    </DoctorLayout>
  );
};
