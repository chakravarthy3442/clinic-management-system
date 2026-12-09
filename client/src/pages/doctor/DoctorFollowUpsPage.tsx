import React, { useCallback, useEffect, useState } from 'react';
import { CalendarPlus, CheckCircle2 } from 'lucide-react';
import { DoctorLayout } from '../../components/layouts/DashboardShell';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDate } from '../../lib/format';

export const DoctorFollowUpsPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingFollowUp, setBookingFollowUp] = useState<any>(null);
  const [date, setDate] = useState(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState('10:00');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api.get<{ followUps: any[] }>('/consultations/follow-ups');
      setFollowUps(res.followUps);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load follow-ups.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const markCompleted = async (id: string) => {
    try {
      await api.patch(`/consultations/${id}/follow-up`, {
        followUpCompleted: true,
        followUpNotes: 'Follow-up reviewed and completed.',
      });
      toast.success('Follow-up marked completed.');
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Update failed.');
    }
  };

  const scheduleAppt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingFollowUp || !user?.doctor?.id) return;
    try {
      await api.post('/appointments', {
        patientId: bookingFollowUp.patientId,
        doctorId: user.doctor.id,
        appointmentDate: date,
        timeSlot,
        appointmentType: 'FOLLOW_UP',
        reasonForVisit: `Follow-up for ${bookingFollowUp.diagnosis || bookingFollowUp.chiefComplaints}`,
        notes,
      });
      toast.success('Follow-up appointment booked.');
      setBookingFollowUp(null);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not schedule follow-up.');
    }
  };

  const todayMs = new Date().setHours(0, 0, 0, 0);

  return (
    <DoctorLayout pageTitle="Follow-up Management">
      {loading ? (
        <LoadingSkeleton />
      ) : (
        <div className="space-y-4">
          {followUps.map((f) => {
            const isOverdue = !f.followUpCompleted && new Date(f.followUpDate).getTime() < todayMs;
            return (
              <div
                key={f.id}
                className={`bg-white rounded-2xl border p-5 shadow-sm flex flex-wrap items-center justify-between gap-4 ${
                  isOverdue ? 'border-rose-300 bg-rose-50/40' : 'border-[#E5DEC9]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#164B36]">{f.patient.fullName}</span>
                    <span className="text-xs text-[#80664A]">({f.patient.patientCode})</span>
                    {isOverdue && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                        OVERDUE
                      </span>
                    )}
                    <StatusBadge status={f.followUpCompleted ? 'COMPLETED' : 'SCHEDULED'} />
                  </div>
                  <p className="text-xs text-[#5B6B62] mt-1">
                    {f.diagnosis || f.chiefComplaints} • Due: <strong>{formatDate(f.followUpDate)}</strong>
                  </p>
                  {f.followUpInstructions && (
                    <p className="text-xs text-[#80664A] mt-0.5">{f.followUpInstructions}</p>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setBookingFollowUp(f)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#164B36] text-[#164B36] text-xs font-semibold"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    Schedule Appointment
                  </button>
                  {!f.followUpCompleted && (
                    <button
                      type="button"
                      onClick={() => markCompleted(f.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#164B36] text-white text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Done
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(bookingFollowUp)}
        onClose={() => setBookingFollowUp(null)}
        title="Schedule Follow-up Appointment"
        maxWidth="max-w-md"
      >
        <form onSubmit={scheduleAppt} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Date</label>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Time Slot (HH:MM)</label>
            <input type="time" required value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Follow-up Notes</label>
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBookingFollowUp(null)} className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold">Book Follow-up</button>
          </div>
        </form>
      </Modal>
    </DoctorLayout>
  );
};
