import React, { useEffect, useState } from 'react';
import { Clock, Save } from 'lucide-react';
import { DoctorLayout } from '../../components/layouts/DashboardShell';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';

const ALL_DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export const DoctorSchedulePage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [doctor, setDoctor] = useState<any>(null);
  const [slots, setSlots] = useState<any[]>([]);
  const [previewDate, setPreviewDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.doctor?.id) return;
    api
      .get<{ doctor: any }>(`/doctors/${user.doctor.id}`)
      .then((res) => setDoctor(res.doctor))
      .finally(() => setLoading(false));
  }, [user?.doctor?.id]);

  useEffect(() => {
    if (!user?.doctor?.id || !previewDate) return;
    api
      .get<{ slots: any[] }>(`/doctors/${user.doctor.id}/available-slots?date=${previewDate}`)
      .then((res) => setSlots(res.slots))
      .catch(() => setSlots([]));
  }, [user?.doctor?.id, previewDate, doctor]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctor) return;
    try {
      const res = await api.patch<{ doctor: any }>(`/doctors/${doctor.id}`, {
        workingDays: doctor.workingDays,
        workingHoursStart: doctor.workingHoursStart,
        workingHoursEnd: doctor.workingHoursEnd,
        breakStart: doctor.breakStart,
        breakEnd: doctor.breakEnd,
        appointmentDuration: Number(doctor.appointmentDuration),
      });
      setDoctor(res.doctor);
      toast.success('Consultation schedule updated.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update schedule.');
    }
  };

  return (
    <DoctorLayout pageTitle="My Schedule & Time Slots">
      {loading || !doctor ? (
        <LoadingSkeleton />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl border border-[#E5DEC9] p-6 shadow-sm space-y-4"
          >
            <h3 className="font-display text-xl font-bold text-[#164B36]">Working Hours & Days</h3>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-2">Working Days</label>
              <div className="flex flex-wrap gap-2">
                {ALL_DAYS.map((day) => {
                  const active = doctor.workingDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setDoctor({
                          ...doctor,
                          workingDays: active
                            ? doctor.workingDays.filter((d: string) => d !== day)
                            : [...doctor.workingDays, day],
                        })
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                        active ? 'bg-[#164B36] text-white' : 'bg-[#F8F5EC] text-[#80664A]'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Start Time</label>
                <input type="time" value={doctor.workingHoursStart} onChange={(e) => setDoctor({ ...doctor, workingHoursStart: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">End Time</label>
                <input type="time" value={doctor.workingHoursEnd} onChange={(e) => setDoctor({ ...doctor, workingHoursEnd: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Break Start</label>
                <input type="time" value={doctor.breakStart || ''} onChange={(e) => setDoctor({ ...doctor, breakStart: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Break End</label>
                <input type="time" value={doctor.breakEnd || ''} onChange={(e) => setDoctor({ ...doctor, breakEnd: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Slot Duration (min)</label>
              <input type="number" min={10} max={90} value={doctor.appointmentDuration} onChange={(e) => setDoctor({ ...doctor, appointmentDuration: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#164B36] text-white text-sm font-semibold"
            >
              <Save className="w-4 h-4 text-[#C5A45B]" />
              Update My Schedule
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-[#E5DEC9] p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#164B36] flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#C5A45B]" />
                Slot Availability Preview
              </h3>
              <input
                type="date"
                value={previewDate}
                onChange={(e) => setPreviewDate(e.target.value)}
                className="px-3 py-1.5 border border-[#E5DEC9] rounded-xl text-xs"
              />
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {slots.map((s) => (
                <div
                  key={s.time}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold text-center border ${
                    s.available
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {s.time} • {s.available ? 'Open' : s.reason}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </DoctorLayout>
  );
};
