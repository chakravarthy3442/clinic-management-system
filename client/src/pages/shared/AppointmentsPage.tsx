import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CalendarPlus, Printer, RefreshCw, XCircle } from 'lucide-react';
import {
  AdminLayout,
  DoctorLayout,
  ReceptionistLayout,
} from '../../components/layouts/DashboardShell';
import { AppointmentCalendar } from '../../components/shared/AppointmentCalendar';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDate, humanizeEnum } from '../../lib/format';

export const AppointmentsPage: React.FC<{ defaultOpenBooking?: boolean }> = ({
  defaultOpenBooking = false,
}) => {
  const { user, lastRealtimeEvent } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [appointments, setAppointments] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('list');

  const [bookOpen, setBookOpen] = useState(
    defaultOpenBooking || Boolean(searchParams.get('patientId'))
  );
  const [editingApt, setEditingApt] = useState<any>(null);
  const [selectedAptPrint, setSelectedAptPrint] = useState<any>(null);

  const [patientId, setPatientId] = useState(searchParams.get('patientId') || '');
  const [doctorId, setDoctorId] = useState('');
  const [appointmentDate, setAppointmentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [timeSlot, setTimeSlot] = useState('');
  const [appointmentType, setAppointmentType] = useState('NEW_CONSULTATION');
  const [reasonForVisit, setReasonForVisit] = useState('');
  const [notes, setNotes] = useState('');
  const [slots, setSlots] = useState<Array<{ time: string; available: boolean; reason?: string }>>([]);
  const [submitting, setSubmitting] = useState(false);

  const Layout =
    user?.role === 'ADMIN'
      ? AdminLayout
      : user?.role === 'DOCTOR'
        ? DoctorLayout
        : ReceptionistLayout;

  const load = useCallback(async () => {
    try {
      const [aptRes, patRes, docRes] = await Promise.all([
        api.get<{ appointments: any[] }>('/appointments'),
        api.get<{ patients: any[] }>('/patients?limit=100'),
        api.get<{ doctors: any[] }>('/doctors?active=true'),
      ]);
      setAppointments(aptRes.appointments);
      setPatients(patRes.patients);
      setDoctors(docRes.doctors);
      if (!doctorId && docRes.doctors.length > 0) {
        setDoctorId(docRes.doctors[0].id);
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [doctorId, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (lastRealtimeEvent) load();
  }, [lastRealtimeEvent, load]);

  useEffect(() => {
    if (!doctorId || !appointmentDate) return;
    api
      .get<{ slots: any[] }>(`/doctors/${doctorId}/available-slots?date=${appointmentDate}`)
      .then((res) => setSlots(res.slots))
      .catch(() => setSlots([]));
  }, [doctorId, appointmentDate, appointments]);

  const handleBookOrReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timeSlot) {
      toast.error('Please select an available time slot.');
      return;
    }
    setSubmitting(true);
    try {
      if (editingApt) {
        await api.patch(`/appointments/${editingApt.id}`, {
          doctorId,
          appointmentDate,
          timeSlot,
          appointmentType,
          reasonForVisit,
          notes,
        });
        toast.success('Appointment rescheduled successfully.');
      } else {
        await api.post('/appointments', {
          patientId,
          doctorId,
          appointmentDate,
          timeSlot,
          appointmentType,
          reasonForVisit,
          notes,
        });
        toast.success('Appointment booked successfully.');
      }
      setBookOpen(false);
      setEditingApt(null);
      setReasonForVisit('');
      setNotes('');
      setTimeSlot('');
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Booking failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/appointments/${id}/status`, { status });
      toast.success(`Appointment marked as ${humanizeEnum(status)}.`);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update status.');
    }
  };

  const openReschedule = (apt: any) => {
    setEditingApt(apt);
    setPatientId(apt.patientId);
    setDoctorId(apt.doctorId);
    setAppointmentDate(apt.appointmentDate.slice(0, 10));
    setTimeSlot(apt.timeSlot);
    setAppointmentType(apt.appointmentType);
    setReasonForVisit(apt.reasonForVisit);
    setNotes(apt.notes || '');
    setBookOpen(true);
  };

  const columns: Column<any>[] = [
    {
      key: 'code',
      header: 'Code / Token',
      render: (a) => (
        <div>
          <div className="font-bold text-[#164B36]">{a.appointmentCode}</div>
          <div className="text-xs text-[#80664A]">Token #{a.tokenNumber ?? '-'}</div>
        </div>
      ),
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (a) => (
        <div>
          <div className="font-semibold">{a.patient.fullName}</div>
          <div className="text-xs text-[#80664A]">
            {a.patient.patientCode} • {a.patient.phone}
          </div>
        </div>
      ),
    },
    {
      key: 'doctor',
      header: 'Doctor',
      render: (a) => a.doctor.fullName,
    },
    {
      key: 'datetime',
      header: 'Date & Slot',
      render: (a) => (
        <div>
          <div className="font-medium">{formatDate(a.appointmentDate)}</div>
          <div className="text-xs text-[#80664A]">{a.timeSlot}</div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (a) => humanizeEnum(a.appointmentType),
    },
    {
      key: 'status',
      header: 'Status',
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (a) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {user?.role !== 'DOCTOR' && ['SCHEDULED', 'CONFIRMED'].includes(a.status) && (
            <button
              type="button"
              onClick={() => updateStatus(a.id, 'CHECKED_IN')}
              className="px-2.5 py-1 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
            >
              Check In
            </button>
          )}
          {user?.role === 'DOCTOR' && !['CANCELLED', 'COMPLETED'].includes(a.status) && (
            <button
              type="button"
              onClick={() =>
                navigate(`/doctor/consultations?patientId=${a.patientId}&appointmentId=${a.id}`)
              }
              className="px-2.5 py-1 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
            >
              Consult
            </button>
          )}
          {!['CANCELLED', 'COMPLETED'].includes(a.status) && (
            <button
              type="button"
              onClick={() => openReschedule(a)}
              className="p-1.5 rounded-lg bg-[#F8F5EC] text-[#164B36]"
              title="Reschedule"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
          {!['CANCELLED', 'COMPLETED'].includes(a.status) && (
            <button
              type="button"
              onClick={() => updateStatus(a.id, 'CANCELLED')}
              className="p-1.5 rounded-lg bg-red-50 text-red-700"
              title="Cancel Appointment"
            >
              <XCircle className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setSelectedAptPrint(a)}
            className="p-1.5 rounded-lg border border-[#E5DEC9] text-[#80664A]"
            title="Print Details"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <Layout pageTitle="Appointments & Schedule">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-white border border-[#E5DEC9] p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                viewMode === 'list' ? 'bg-[#164B36] text-white' : 'text-[#80664A]'
              }`}
            >
              List View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                viewMode === 'calendar' ? 'bg-[#164B36] text-white' : 'text-[#80664A]'
              }`}
            >
              Calendar View
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingApt(null);
              setBookOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-xs font-semibold"
          >
            <CalendarPlus className="w-4 h-4 text-[#C5A45B]" />
            Book New Appointment
          </button>
        </div>

        {loading ? (
          <LoadingSkeleton />
        ) : viewMode === 'calendar' ? (
          <AppointmentCalendar appointments={appointments} onSelectAppointment={setSelectedAptPrint} />
        ) : (
          <DataTable columns={columns} data={appointments} keyExtractor={(a) => a.id} />
        )}
      </div>

      {/* Book / Reschedule Modal */}
      <Modal
        open={bookOpen}
        onClose={() => {
          setBookOpen(false);
          setEditingApt(null);
        }}
        title={editingApt ? 'Reschedule Appointment' : 'Book Appointment'}
        subtitle="Double-booking prevention & live doctor slot availability"
      >
        <form onSubmit={handleBookOrReschedule} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                Patient *
              </label>
              <select
                required
                disabled={Boolean(editingApt)}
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
                Doctor *
              </label>
              <select
                required
                value={doctorId}
                onChange={(e) => {
                  setDoctorId(e.target.value);
                  setTimeSlot('');
                }}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName} — {d.specialization}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                Appointment Date *
              </label>
              <input
                type="date"
                required
                value={appointmentDate}
                onChange={(e) => {
                  setAppointmentDate(e.target.value);
                  setTimeSlot('');
                }}
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                Appointment Type
              </label>
              <select
                value={appointmentType}
                onChange={(e) => setAppointmentType(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
              >
                <option value="NEW_CONSULTATION">New Consultation</option>
                <option value="FOLLOW_UP">Follow-up Consultation</option>
                <option value="PANCHAKARMA">Panchakarma Consultation</option>
                <option value="GENERAL">General Consultation</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-2">
              Available Time Slots *
            </label>
            {slots.length === 0 ? (
              <p className="text-xs text-red-600">No slots available on this date for the selected doctor.</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-44 overflow-y-auto p-1">
                {slots.map((s) => (
                  <button
                    key={s.time}
                    type="button"
                    disabled={!s.available && s.time !== editingApt?.timeSlot}
                    onClick={() => setTimeSlot(s.time)}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                      timeSlot === s.time
                        ? 'bg-[#164B36] text-white border-[#164B36]'
                        : s.available
                          ? 'bg-white text-[#164B36] border-[#E5DEC9] hover:border-[#245B43]'
                          : 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed line-through'
                    }`}
                  >
                    {s.time}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
              Reason for Visit *
            </label>
            <input
              type="text"
              required
              value={reasonForVisit}
              onChange={(e) => setReasonForVisit(e.target.value)}
              placeholder="Primary health concern"
              className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBookOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold"
            >
              {submitting ? 'Saving...' : editingApt ? 'Save Reschedule' : 'Confirm Appointment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Print Slip Modal */}
      <Modal
        open={Boolean(selectedAptPrint)}
        onClose={() => setSelectedAptPrint(null)}
        title="Appointment Slip"
        maxWidth="max-w-md"
      >
        {selectedAptPrint && (
          <div className="space-y-3 text-sm print-container">
            <div className="text-center border-b border-[#E5DEC9] pb-3">
              <div className="font-display text-xl font-bold text-[#164B36]">SREE PRIYA CLINIC</div>
              <div className="text-xs text-[#80664A]">Appointment Confirmation</div>
            </div>
            <p><strong>Code:</strong> {selectedAptPrint.appointmentCode}</p>
            <p><strong>Token #:</strong> {selectedAptPrint.tokenNumber ?? '-'}</p>
            <p><strong>Patient:</strong> {selectedAptPrint.patient.fullName} ({selectedAptPrint.patient.patientCode})</p>
            <p><strong>Doctor:</strong> {selectedAptPrint.doctor.fullName}</p>
            <p><strong>Date & Time:</strong> {formatDate(selectedAptPrint.appointmentDate)} at {selectedAptPrint.timeSlot}</p>
            <p><strong>Type:</strong> {humanizeEnum(selectedAptPrint.appointmentType)}</p>
            <p><strong>Reason:</strong> {selectedAptPrint.reasonForVisit}</p>
            <div className="flex justify-end pt-3 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#164B36] text-white text-xs font-semibold"
              >
                <Printer className="w-4 h-4" />
                Print Slip
              </button>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
};
