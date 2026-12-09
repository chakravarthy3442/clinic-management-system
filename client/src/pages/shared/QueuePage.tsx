import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, RefreshCw, UserCheck } from 'lucide-react';
import {
  AdminLayout,
  DoctorLayout,
  ReceptionistLayout,
} from '../../components/layouts/DashboardShell';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatWaitingDuration, humanizeEnum } from '../../lib/format';

const QUEUE_STATUSES = [
  'SCHEDULED',
  'CONFIRMED',
  'CHECKED_IN',
  'WAITING',
  'WITH_DOCTOR',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
];

export const QueuePage: React.FC = () => {
  const { user, lastRealtimeEvent } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [queue, setQueue] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const Layout =
    user?.role === 'ADMIN'
      ? AdminLayout
      : user?.role === 'DOCTOR'
        ? DoctorLayout
        : ReceptionistLayout;

  const load = useCallback(async () => {
    try {
      const res = await api.get<{ queue: any[] }>('/appointments/queue/today');
      setQueue(res.queue);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load queue.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (lastRealtimeEvent) load();
  }, [lastRealtimeEvent, load]);

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/appointments/${id}/status`, { status });
      toast.success(`Queue status updated to ${humanizeEnum(status)}.`);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update status.');
    }
  };

  const nextWaiting = queue.find((q) => ['CHECKED_IN', 'WAITING'].includes(q.status));

  const columns: Column<any>[] = [
    {
      key: 'token',
      header: 'Token #',
      render: (q) => (
        <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#164B36] text-[#C5A45B] font-bold">
          #{q.tokenNumber ?? '-'}
        </span>
      ),
    },
    {
      key: 'patient',
      header: 'Patient Name',
      render: (q) => (
        <div>
          <div className="font-bold text-[#164B36]">{q.patient.fullName}</div>
          <div className="text-xs text-[#80664A]">{q.patient.patientCode}</div>
        </div>
      ),
    },
    { key: 'time', header: 'Appointment Time', render: (q) => q.timeSlot },
    { key: 'wait', header: 'Waiting Duration', render: (q) => formatWaitingDuration(q.checkedInAt) },
    { key: 'doctor', header: 'Doctor', render: (q) => q.doctor.fullName },
    { key: 'type', header: 'Type', render: (q) => humanizeEnum(q.appointmentType) },
    { key: 'status', header: 'Status', render: (q) => <StatusBadge status={q.status} /> },
    {
      key: 'action',
      header: 'Actions',
      render: (q) => (
        <div className="flex flex-wrap items-center gap-2">
          {user?.role === 'DOCTOR' ? (
            <>
              {!['COMPLETED', 'CANCELLED'].includes(q.status) && (
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/doctor/consultations?patientId=${q.patientId}&appointmentId=${q.id}`)
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
                >
                  Open & Consult <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              {q.status === 'WITH_DOCTOR' && (
                <button
                  type="button"
                  onClick={() => updateStatus(q.id, 'COMPLETED')}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                >
                  Mark Completed
                </button>
              )}
            </>
          ) : (
            <div className="flex items-center gap-2">
              {['SCHEDULED', 'CONFIRMED'].includes(q.status) && (
                <button
                  type="button"
                  onClick={() => updateStatus(q.id, 'CHECKED_IN')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Check In
                </button>
              )}
              <select
                value={q.status}
                onChange={(e) => updateStatus(q.id, e.target.value)}
                className="px-2 py-1.5 bg-white border border-[#E5DEC9] rounded-lg text-xs"
              >
                {QUEUE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {humanizeEnum(st)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <Layout pageTitle="Today's Live Patient Queue">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#80664A]">
            Synchronized across Reception and Doctor portals in real time.
          </p>
          <div className="flex items-center gap-2">
            {user?.role === 'DOCTOR' && nextWaiting && (
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/doctor/consultations?patientId=${nextWaiting.patientId}&appointmentId=${nextWaiting.id}`
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C5A45B] text-[#164B36] text-xs font-bold"
              >
                Next Waiting: #{nextWaiting.tokenNumber} {nextWaiting.patient.fullName}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E5DEC9] text-xs font-semibold text-[#164B36]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh Queue
            </button>
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton />
        ) : (
          <DataTable
            columns={columns}
            data={queue}
            keyExtractor={(q) => q.id}
            emptyTitle="No patients in today's queue"
            emptyDescription="Appointments booked or checked in for today will appear here automatically."
          />
        )}
      </div>
    </Layout>
  );
};
