import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Clock,
  UserCheck,
  CheckCircle2,
  CalendarClock,
  Users,
  Stethoscope,
  ArrowRight,
} from 'lucide-react';
import { DoctorLayout } from '../../components/layouts/DashboardShell';
import { DashboardCard } from '../../components/ui/DashboardCard';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDate, formatWaitingDuration, humanizeEnum } from '../../lib/format';

export const DoctorDashboardPage: React.FC = () => {
  const { lastRealtimeEvent } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.get<any>('/dashboard/doctor');
      setData(res);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load doctor dashboard.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (lastRealtimeEvent) load();
  }, [lastRealtimeEvent, load]);

  return (
    <DoctorLayout pageTitle="DOCTOR DASHBOARD">
      {loading || !data ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <div className="space-y-6">
          {/* 7 Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardCard title="Today's Appointments" value={data.cards.todaysAppointments} icon={CalendarDays} accent="forest" />
            <DashboardCard title="Waiting Patients" value={data.cards.waitingPatients} icon={Clock} accent="gold" />
            <DashboardCard title="Checked-in Patients" value={data.cards.checkedInPatients} icon={UserCheck} accent="sage" />
            <DashboardCard title="Completed Consultations" value={data.cards.completedConsultations} icon={CheckCircle2} accent="forest" />
            <DashboardCard title="Upcoming Appointments" value={data.cards.upcomingAppointments} icon={Stethoscope} accent="earth" />
            <DashboardCard title="Pending Follow-ups" value={data.cards.pendingFollowUps} icon={CalendarClock} accent="gold" />
            <DashboardCard title="Total Patients Treated" value={data.cards.totalPatientsTreated} icon={Users} accent="forest" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Waiting Queue */}
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-lg font-bold text-[#164B36]">
                  Current Checked-in Waiting Queue
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/doctor/queue')}
                  className="text-xs font-semibold text-[#245B43] hover:underline"
                >
                  Open Queue →
                </button>
              </div>
              {data.waitingQueue.length === 0 ? (
                <p className="text-sm text-[#80664A] py-4">
                  No patients waiting in queue right now.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.waitingQueue.map((q: any) => (
                    <div
                      key={q.id}
                      className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-sm text-[#164B36]">
                          Token #{q.tokenNumber ?? '-'} • {q.patient.fullName}{' '}
                          <span className="text-xs font-normal text-[#80664A]">
                            ({q.patient.patientCode})
                          </span>
                        </div>
                        <div className="text-xs text-[#5B6B62]">
                          Slot {q.timeSlot} • Waiting: {formatWaitingDuration(q.checkedInAt)} •{' '}
                          {humanizeEnum(q.appointmentType)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/doctor/consultations?patientId=${q.patient.id}&appointmentId=${q.id}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
                      >
                        Start Consultation <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Today's Appointments */}
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-lg font-bold text-[#164B36]">
                  Today's Appointments
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/doctor/appointments')}
                  className="text-xs font-semibold text-[#245B43] hover:underline"
                >
                  View All →
                </button>
              </div>
              {data.todaysAppointments.length === 0 ? (
                <p className="text-sm text-[#80664A] py-4">No appointments assigned today.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.todaysAppointments.map((a: any) => (
                    <div
                      key={a.id}
                      className="p-3.5 rounded-xl bg-[#F8F5EC] border border-[#E5DEC9] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-sm text-[#164B36]">
                          {a.timeSlot} • {a.patient.fullName}
                        </div>
                        <div className="text-xs text-[#5B6B62]">
                          {a.reasonForVisit}
                        </div>
                      </div>
                      <StatusBadge status={a.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Follow-up Reminders */}
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-3">
                Follow-up Reminders
              </h3>
              <div className="space-y-2">
                {data.pendingFollowUps.map((f: any) => (
                  <div key={f.id} className="p-3 rounded-xl bg-[#F8F5EC] text-xs flex justify-between">
                    <div>
                      <div className="font-bold text-[#164B36]">{f.patient.fullName}</div>
                      <div className="text-[#80664A]">{f.diagnosis || f.chiefComplaints}</div>
                    </div>
                    <span className="font-semibold text-[#80664A]">{formatDate(f.followUpDate)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Patient Records */}
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-3">
                Recent Consultations
              </h3>
              <div className="space-y-2">
                {data.recentConsultations.map((c: any) => (
                  <div key={c.id} className="p-3 rounded-xl bg-[#F8F5EC] text-xs flex justify-between">
                    <div>
                      <div className="font-bold text-[#164B36]">{c.patient.fullName}</div>
                      <div className="text-[#80664A] truncate max-w-[180px]">
                        {c.diagnosis || c.chiefComplaints}
                      </div>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Prescriptions */}
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-3">
                Recent Prescriptions
              </h3>
              <div className="space-y-2">
                {data.recentPrescriptions.map((rx: any) => (
                  <div key={rx.id} className="p-3 rounded-xl bg-[#F8F5EC] text-xs flex justify-between">
                    <div>
                      <div className="font-bold text-[#164B36]">{rx.patient.fullName}</div>
                      <div className="text-[#80664A]">
                        {rx.prescriptionCode} • {rx.medicines.length} medicine(s)
                      </div>
                    </div>
                    <StatusBadge status={rx.status} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </DoctorLayout>
  );
};
