import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import {
  AdminLayout,
  DoctorLayout,
  ReceptionistLayout,
} from '../../components/layouts/DashboardShell';

export const ProfilePage: React.FC = () => {
  const { user, refreshMe } = useAuth();
  const toast = useToast();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const Layout =
    user?.role === 'ADMIN'
      ? AdminLayout
      : user?.role === 'DOCTOR'
        ? DoctorLayout
        : ReceptionistLayout;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/auth/profile', {
        fullName,
        phone,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      toast.success('Profile updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      await refreshMe();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout pageTitle="My Profile">
      <div className="max-w-2xl space-y-6">
        <div className="bg-white rounded-2xl border border-[#E5DEC9] p-6 shadow-sm">
          <div className="flex items-center gap-4 pb-5 border-b border-[#F0ECE0]">
            <div className="w-16 h-16 rounded-2xl bg-[#164B36] text-[#C5A45B] flex items-center justify-center font-display text-3xl font-bold">
              {user?.fullName?.charAt(0)}
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-[#164B36]">{user?.fullName}</h2>
              <p className="text-sm text-[#80664A]">
                {user?.email} • Role: <span className="font-bold text-[#164B36]">{user?.role}</span>
              </p>
              {user?.doctor && (
                <p className="text-xs text-[#245B43] mt-0.5">
                  {user.doctor.qualification} • {user.doctor.specialization} • Reg: {user.doctor.registrationNumber || 'N/A'}
                </p>
              )}
            </div>
          </div>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#F0ECE0]">
              <h4 className="text-sm font-bold text-[#164B36] mb-3">Change Password (Optional)</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                    Current Password
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-sm font-semibold"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
};
