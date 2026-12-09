import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import {
  AdminLayout,
  DoctorLayout,
  ReceptionistLayout,
} from '../../components/layouts/DashboardShell';
import { EmptyState } from '../../components/ui/EmptyState';

export const NotificationsPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [notifications, setNotifications] = useState<any[]>([]);

  const load = async () => {
    const res = await api.get<{ notifications: any[] }>('/notifications');
    setNotifications(res.notifications);
  };

  useEffect(() => {
    load();
  }, []);

  const markAll = async () => {
    await api.post('/notifications/read-all');
    toast.success('All notifications marked as read.');
    load();
  };

  const markOne = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    load();
  };

  const Layout =
    user?.role === 'ADMIN'
      ? AdminLayout
      : user?.role === 'DOCTOR'
        ? DoctorLayout
        : ReceptionistLayout;

  return (
    <Layout pageTitle="Notifications">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[#80664A]">
            <Bell className="w-4 h-4 text-[#164B36]" />
            Clinic activity & real-time alerts
          </div>
          <button
            type="button"
            onClick={markAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#164B36] text-white text-xs font-semibold"
          >
            <CheckCheck className="w-4 h-4" />
            Mark All Read
          </button>
        </div>

        {notifications.length === 0 ? (
          <EmptyState title="No notifications" description="You are all caught up." />
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.isRead && markOne(n.id)}
                className={`p-4 rounded-2xl border transition-colors cursor-pointer flex items-start justify-between gap-4 ${
                  n.isRead
                    ? 'bg-white border-[#E5DEC9]'
                    : 'bg-[#F8F5EC] border-[#C5A45B]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#164B36]">{n.title}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#164B36]/10 text-[#164B36]">
                      {n.category}
                    </span>
                  </div>
                  <p className="text-sm text-[#3C4A42] mt-1">{n.message}</p>
                  <p className="text-xs text-[#80664A] mt-1">{formatDateTime(n.createdAt)}</p>
                </div>
                {!n.isRead && (
                  <span className="px-2.5 py-1 rounded-full bg-[#C5A45B] text-[#164B36] text-[10px] font-bold">
                    Unread
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};
