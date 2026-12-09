import React, { useEffect, useState } from 'react';
import { Printer, UserCheck } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { formatDate, formatINR, humanizeEnum } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { LoadingSkeleton } from '../ui/LoadingSkeleton';
import { StatusBadge } from '../ui/StatusBadge';
import { downloadPrescriptionPdf } from '../../lib/pdf';

interface PatientProfileViewProps {
  patientId: string;
  onStartConsultation?: (patient: any) => void;
}

export const PatientProfileView: React.FC<PatientProfileViewProps> = ({
  patientId,
  onStartConsultation,
}) => {
  const { user, clinic } = useAuth();
  const toast = useToast();
  const [patient, setPatient] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'overview' | 'appointments' | 'consultations' | 'prescriptions' | 'treatments' | 'billing'>('overview');

  const isReceptionist = user?.role === 'RECEPTIONIST';
  const isDoctor = user?.role === 'DOCTOR';

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get<{ patient: any }>(`/patients/${patientId}`)
      .then((res) => {
        if (active) setPatient(res.patient);
      })
      .catch((err) => {
        toast.error(err instanceof ApiError ? err.message : 'Failed to load patient profile');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [patientId]);

  if (loading) return <LoadingSkeleton rows={3} />;
  if (!patient) return <div className="text-sm text-[#80664A]">Patient record not found.</div>;

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'appointments', label: `Appointments (${patient.appointments?.length || 0})` },
    ...(!isReceptionist
      ? [{ key: 'consultations', label: `Consultations (${patient.consultations?.length || 0})` }]
      : []),
    { key: 'prescriptions', label: `Prescriptions (${patient.prescriptions?.length || 0})` },
    { key: 'treatments', label: `Treatment Plans (${patient.treatmentPlans?.length || 0})` },
    ...(!isDoctor ? [{ key: 'billing', label: `Billing (${patient.invoices?.length || 0})` }] : []),
  ] as const;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#164B36] text-[#C5A45B] flex items-center justify-center font-display text-2xl font-bold">
            {patient.fullName?.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="font-display text-2xl font-bold text-[#164B36]">
                {patient.fullName}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#F8F5EC] text-[#80664A] border border-[#E5DEC9]">
                {patient.patientCode}
              </span>
            </div>
            <p className="text-sm text-[#5B6B62] mt-0.5">
              {patient.age} yrs • {humanizeEnum(patient.gender)} • {patient.phone}
              {patient.bloodGroup ? ` • Blood: ${patient.bloodGroup}` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5DEC9] text-xs font-semibold text-[#164B36] hover:bg-[#F8F5EC]"
          >
            <Printer className="w-4 h-4" />
            Print Profile
          </button>
          {isDoctor && onStartConsultation && (
            <button
              type="button"
              onClick={() => onStartConsultation(patient)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-xs font-semibold"
            >
              <UserCheck className="w-4 h-4" />
              New Consultation
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5DEC9] pb-2 no-print">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as typeof tab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              tab === t.key
                ? 'bg-[#164B36] text-white'
                : 'bg-white text-[#80664A] border border-[#E5DEC9] hover:text-[#164B36]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 space-y-2 text-sm">
            <h4 className="font-bold text-[#164B36] mb-3">Contact & Registration</h4>
            <p><span className="text-[#80664A]">Phone:</span> {patient.phone}</p>
            <p><span className="text-[#80664A]">Alt Phone:</span> {patient.altPhone || '—'}</p>
            <p><span className="text-[#80664A]">Email:</span> {patient.email || '—'}</p>
            <p><span className="text-[#80664A]">Address:</span> {patient.address}</p>
            <p><span className="text-[#80664A]">Emergency Contact:</span> {patient.emergencyContact}</p>
            <p><span className="text-[#80664A]">Registered On:</span> {formatDate(patient.registrationDate)}</p>
          </div>
          {!isReceptionist && (
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 space-y-3 text-sm">
              <h4 className="font-bold text-[#164B36]">Clinical Baseline</h4>
              <div>
                <div className="text-xs font-bold uppercase text-[#80664A]">Known Allergies</div>
                <p className="mt-0.5 text-red-700 font-medium">{patient.knownAllergies || 'None reported'}</p>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-[#80664A]">Medical History</div>
                <p className="mt-0.5">{patient.medicalHistory || 'No prior history recorded'}</p>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-[#80664A]">Current Medications</div>
                <p className="mt-0.5">{patient.currentMedications || 'None'}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'appointments' && (
        <div className="space-y-2.5">
          {(patient.appointments || []).map((a: any) => (
            <div key={a.id} className="bg-white rounded-xl border border-[#E5DEC9] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm text-[#164B36]">
                  {a.appointmentCode} • {formatDate(a.appointmentDate)} at {a.timeSlot}
                </div>
                <div className="text-xs text-[#5B6B62]">
                  {a.doctor?.fullName} • {humanizeEnum(a.appointmentType)} • {a.reasonForVisit}
                </div>
              </div>
              <StatusBadge status={a.status} />
            </div>
          ))}
        </div>
      )}

      {tab === 'consultations' && !isReceptionist && (
        <div className="space-y-3">
          {(patient.consultations || []).map((c: any) => (
            <div key={c.id} className="bg-white rounded-2xl border border-[#E5DEC9] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-bold text-[#164B36]">
                  {c.consultationCode} — {formatDate(c.consultationDate)} ({c.doctor?.fullName})
                </div>
                <StatusBadge status={c.status} />
              </div>
              <p className="text-sm"><span className="font-semibold text-[#80664A]">Chief Complaints:</span> {c.chiefComplaints}</p>
              <p className="text-sm"><span className="font-semibold text-[#80664A]">Diagnosis:</span> {c.diagnosis || '—'}</p>
              {c.prakritiAssessment && (
                <p className="text-xs text-[#245B43]">
                  Prakriti: {c.prakritiAssessment} | Vata: {c.vataAssessment || '-'} | Pitta: {c.pittaAssessment || '-'} | Kapha: {c.kaphaAssessment || '-'}
                </p>
              )}
              {c.clinicalNotes && (
                <p className="text-xs bg-[#F8F5EC] p-3 rounded-xl text-[#3C4A42]">{c.clinicalNotes}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'prescriptions' && (
        <div className="space-y-3">
          {(patient.prescriptions || []).map((rx: any) => (
            <div key={rx.id} className="bg-white rounded-2xl border border-[#E5DEC9] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-[#164B36]">
                    {rx.prescriptionCode} • {formatDate(rx.prescriptionDate)}
                  </div>
                  <div className="text-xs text-[#80664A]">
                    Prescribed by {rx.doctor?.fullName} • {rx.diagnosis || 'Ayurvedic Care'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={rx.status} />
                  <button
                    type="button"
                    onClick={() => downloadPrescriptionPdf({ ...rx, patient }, clinic)}
                    className="px-3 py-1.5 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
                  >
                    Download PDF
                  </button>
                </div>
              </div>
              <div className="divide-y divide-[#F0ECE0] text-xs">
                {(rx.medicines || []).map((m: any) => (
                  <div key={m.id} className="py-2 flex flex-wrap justify-between gap-2">
                    <span className="font-semibold text-[#164B36]">{m.medicineName}</span>
                    <span className="text-[#5B6B62]">
                      {m.dosage} • {m.frequency} • {m.duration} ({m.route})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'treatments' && (
        <div className="space-y-3">
          {(patient.treatmentPlans || []).map((tp: any) => (
            <div key={tp.id} className="bg-white rounded-2xl border border-[#E5DEC9] p-5">
              <div className="flex items-center justify-between">
                <div className="font-bold text-[#164B36]">
                  {tp.planCode} — {tp.treatmentName}
                </div>
                <StatusBadge status={tp.status} />
              </div>
              <p className="text-xs text-[#80664A] mt-1">
                {tp.numberOfSessions} sessions ({tp.sessionFrequency}) • Start: {formatDate(tp.startDate)}
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === 'billing' && !isDoctor && (
        <div className="space-y-2.5">
          {(patient.invoices || []).map((inv: any) => (
            <div key={inv.id} className="bg-white rounded-xl border border-[#E5DEC9] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm text-[#164B36]">
                  {inv.invoiceNumber} • {formatDate(inv.invoiceDate)}
                </div>
                <div className="text-xs text-[#5B6B62]">
                  Total: {formatINR(inv.totalAmount)} | Paid: {formatINR(inv.paidAmount)} | Balance: {formatINR(inv.balanceAmount)}
                </div>
              </div>
              <StatusBadge status={inv.status} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
