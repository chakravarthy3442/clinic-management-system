import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Stethoscope,
  UserCog,
  CalendarDays,
  FileText,
  IndianRupee,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { AdminLayout } from '../../components/layouts/DashboardShell';
import { DashboardCard } from '../../components/ui/DashboardCard';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDateTime, formatINR, humanizeEnum } from '../../lib/format';

const CHART_COLORS = ['#164B36', '#245B43', '#C5A45B', '#80664A', '#A8B99B', '#3E7B5E', '#D4B878'];

export const AdminDashboardPage: React.FC = () => {
  const { lastRealtimeEvent } = useAuth();
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.get<any>('/dashboard/admin');
      setData(res);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load admin analytics.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (lastRealtimeEvent) load();
  }, [lastRealtimeEvent, load]);

  return (
    <AdminLayout pageTitle="Admin Overview & Analytics">
      {loading || !data ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <div className="space-y-6">
          {/* 8 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <DashboardCard title="Total Patients" value={data.cards.totalPatients} icon={Users} accent="forest" />
            <DashboardCard title="Total Doctors" value={data.cards.totalDoctors} icon={Stethoscope} accent="sage" />
            <DashboardCard title="Total Active Staff" value={data.cards.totalStaff} icon={UserCog} accent="earth" />
            <DashboardCard title="Today's Appointments" value={data.cards.todaysAppointments} icon={CalendarDays} accent="gold" />
            <DashboardCard title="Total Consultations" value={data.cards.totalConsultations} icon={FileText} accent="forest" />
            <DashboardCard title="Today's Revenue" value={formatINR(data.cards.todaysRevenue)} icon={IndianRupee} accent="gold" />
            <DashboardCard title="Monthly Revenue" value={formatINR(data.cards.monthlyRevenue)} icon={TrendingUp} accent="forest" />
            <DashboardCard title="Pending Payments" value={formatINR(data.cards.pendingPayments)} icon={AlertCircle} accent="earth" />
          </div>

          {/* 6 Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-4">
                Monthly Patient Registrations
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.monthlyPatientRegistrations}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0ECE0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Patients" fill="#164B36" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-4">
                Daily Appointment Statistics (Last 7 Days)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.dailyAppointmentStats}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0ECE0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="appointments" name="Booked" fill="#245B43" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="completed" name="Completed" fill="#C5A45B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-4">
                Monthly Revenue (INR ₹)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.charts.monthlyRevenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0ECE0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v: number) => formatINR(v)} />
                    <Line
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue"
                      stroke="#164B36"
                      strokeWidth={3}
                      dot={{ fill: '#C5A45B', r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-4">
                Doctor-wise Consultation Statistics
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.doctorWiseConsultations} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0ECE0" />
                    <XAxis type="number" allowDecimals={false} />
                    <YAxis type="category" dataKey="doctor" width={130} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="consultations" name="Consultations" fill="#164B36" radius={[0, 6, 6, 0]} />
                    <Bar dataKey="appointments" name="Appointments" fill="#A8B99B" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-4">
                Appointment Status Distribution
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.charts.appointmentStatusDistribution}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="50%"
                      outerRadius={85}
                      label={(e) => `${humanizeEnum(e.status)} (${e.count})`}
                    >
                      {data.charts.appointmentStatusDistribution.map((_: any, i: number) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-4">
                Ayurvedic Treatment Statistics
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.treatmentStatistics}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0ECE0" />
                    <XAxis dataKey="treatment" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" name="Plans" fill="#80664A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Alerts & Recent Audit Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-3">
                Low Stock Medicine Alerts
              </h3>
              {data.lowStockAlerts.length === 0 ? (
                <p className="text-sm text-[#5B6B62]">All medicines are adequately stocked.</p>
              ) : (
                <div className="space-y-2">
                  {data.lowStockAlerts.map((m: any) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm"
                    >
                      <span className="font-semibold text-amber-900">{m.name}</span>
                      <span className="text-xs font-bold text-amber-800">
                        {m.availableQuantity} left (Reorder at {m.reorderLevel})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-[#164B36] mb-3">
                Recent System Audit Logs
              </h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {data.recentAuditLogs.map((log: any) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-[#F8F5EC] border border-[#E5DEC9] text-xs"
                  >
                    <div className="flex justify-between font-bold text-[#164B36]">
                      <span>{log.action}</span>
                      <span className="text-[#80664A]">{formatDateTime(log.createdAt)}</span>
                    </div>
                    <p className="text-[#3C4A42] mt-0.5">{log.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
