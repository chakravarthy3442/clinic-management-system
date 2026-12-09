import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  UserPlus,
  Clock,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  IndianRupee,
  Receipt,
} from 'lucide-react';
import { ReceptionistLayout } from '../../components/layouts/DashboardShell';
import { DashboardCard } from '../../components/ui/DashboardCard';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDate, formatINR, humanizeEnum } from '../../lib/format';

export const ReceptionistDashboardPage: React.FC = () => {
  const { lastRealtimeEvent } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.get<any>('/dashboard/receptionist');
      setData(res);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load dashboard.');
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

  const handleQuickCheckIn = async (appointmentId: string) => {
    try {
      await api.patch(`/appointments/${appointmentId}/status`, { status: 'CHECKED_IN' });
      toast.success('Patient checked in and added to doctor queue.');
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not check in patient.');
    }
  };

  return (
    <ReceptionistLayout pageTitle="RECEPTIONIST DASHBOARD">
      {loading || !data ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="bg-white rounded-2xl border border-[#E5DEC9] p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#164B36]">Front Desk Quick Actions</h2>
              <p className="text-xs text-[#80664A]">Streamlined workflow for walk-ins, bookings, check-ins, and billing</p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/receptionist/register-patient')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-xs font-semibold"
              >
                <UserPlus className="w-4 h-4 text-[#C5A45B]" />
                Register Patient
              </button>
              <button
                type="button"
                onClick={() => navigate('/receptionist/book-appointment')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#245B43] hover:bg-[#164B36] text-white text-xs font-semibold"
              >
                <CalendarDays className="w-4 h-4 text-[#C5A45B]" />
                Book Appointment
              </button>
              <button
                type="button"
                onClick={() => navigate('/receptionist/queue')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#164B36] text-[#164B36] hover:bg-[#F8F5EC] text-xs font-semibold"
              >
                <UserCheck className="w-4 h-4" />
                Check Patient In
              </button>
              <button
                type="button"
                onClick={() => navigate('/receptionist/billing')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C5A45B] hover:bg-[#b5944d] text-[#164B36] text-xs font-bold"
              >
                <Receipt className="w-4 h-4" />
                Generate Bill
              </button>
            </div>
          </div>

          {/* 7 Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardCard title="Today's Appointments" value={data.cards.todaysAppointments} icon={CalendarDays} accent="forest" />
            <DashboardCard title="New Patients Today" value={data.cards.newPatientsToday} icon={UserPlus} accent="sage" />
            <DashboardCard title="Waiting Patients" value={data.cards.waitingPatients} icon={Clock} accent="gold" />
            <DashboardCard title="Checked-in Patients" value={data.cards.checkedInPatients} icon={UserCheck} accent="forest" />
            <DashboardCard title="Completed Appointments" value={data.cards.completedAppointments} icon={CheckCircle2} accent="sage" />
            <DashboardCard title="Pending Payments" value={formatINR(data.cards.pendingPayments)} icon={AlertCircle} accent="earth" />
            <DashboardCard title="Today's Collection" value={formatINR(data.cards.todaysCollection)} icon={IndianRupee} accent="gold" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Today's Appointments */}
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-lg font-bold text-[#164B36]">Today's Appointment List</h3>
                <button
                  type="button"
                  onClick={() => navigate('/receptionist/queue')}
                  className="text-xs font-semibold text-[#245B43] hover:underline"
                >
                  Open Live Queue →
                </button>
              </div>
              {data.todaysAppointments.length === 0 ? (
                <p className="text-sm text-[#80664A] py-4">No appointments scheduled for today.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.todaysAppointments.map((apt: any) => (
                    <div
                      key={apt.id}
                      className="p-3.5 rounded-xl bg-[#F8F5EC]/70 border border-[#E5DEC9] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-sm font-bold text-[#164B36]">
                          Token #{apt.tokenNumber ?? '-'} • {apt.patient.fullName}{' '}
                          <span className="text-xs font-normal text-[#80664A]">
                            ({apt.patient.patientCode})
                          </span>
                        </div>
                        <div className="text-xs text-[#5B6B62]">
                          {apt.timeSlot} • {apt.doctor.fullName} • {humanizeEnum(apt.appointmentType)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={apt.status} />
                        {['SCHEDULED', 'CONFIRMED'].includes(apt.status) && (
                          <button
                            type="button"
                            onClick={() => handleQuickCheckIn(apt.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
                          >
                            Check In
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Waiting Patient Queue */}
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-4">
                Waiting Patient Queue
              </h3>
              {data.waitingQueue.length === 0 ? (
                <p className="text-sm text-[#80664A] py-4">No patients currently waiting.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.waitingQueue.map((q: any) => (
                    <div
                      key={q.id}
                      className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-bold text-[#164B36]">
                          Token #{q.tokenNumber ?? '-'} — {q.patient.fullName}
                        </div>
                        <div className="text-xs text-[#80664A]">
                          {q.doctor.fullName} • Slot {q.timeSlot}
                        </div>
                      </div>
                      <StatusBadge status={q.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recently Registered Patients */}
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-3">
                Recently Registered Patients
              </h3>
              <div className="space-y-2">
                {data.recentPatients.map((p: any) => (
                  <div key={p.id} className="p-2.5 rounded-xl bg-[#F8F5EC] text-xs flex justify-between">
                    <div>
                      <div className="font-bold text-[#164B36]">{p.fullName}</div>
                      <div className="text-[#80664A]">{p.patientCode} • {p.phone}</div>
                    </div>
                    <span className="text-[#5B6B62]">{formatDate(p.registrationDate)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Upcoming Appointments */}
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-3">
                Upcoming Appointments
              </h3>
              {data.upcomingAppointments.length === 0 ? (
                <p className="text-xs text-[#80664A]">No upcoming appointments.</p>
              ) : (
                <div className="space-y-2">
                  {data.upcomingAppointments.map((a: any) => (
                    <div key={a.id} className="p-2.5 rounded-xl bg-[#F8F5EC] text-xs flex justify-between">
                      <div>
                        <div className="font-bold text-[#164B36]">{a.patient.fullName}</div>
                        <div className="text-[#80664A]">{a.doctor.fullName}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{formatDate(a.appointmentDate)}</div>
                        <div className="text-[#80664A]">{a.timeSlot}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Payments */}
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-3">Recent Payments</h3>
              <div className="space-y-2">
                {data.recentPayments.map((pay: any) => (
                  <div key={pay.id} className="p-2.5 rounded-xl bg-[#F8F5EC] text-xs flex justify-between">
                    <div>
                      <div className="font-bold text-[#164B36]">{pay.patient.fullName}</div>
                      <div className="text-[#80664A]">{pay.receiptNumber} • {pay.paymentMethod}</div>
                    </div>
                    <div className="font-bold text-emerald-700">{formatINR(pay.amount)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </ReceptionistLayout>
  );
};
