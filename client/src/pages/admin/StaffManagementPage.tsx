import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, Plus, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { AdminLayout } from '../../components/layouts/DashboardShell';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SearchBar } from '../../components/ui/SearchBar';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDateTime } from '../../lib/format';

export const StaffManagementPage: React.FC<{ roleFilter?: 'RECEPTIONIST' | 'ALL' }> = ({
  roleFilter = 'ALL',
}) => {
  const toast = useToast();
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [resetUser, setResetUser] = useState<any>(null);
  const [confirmToggle, setConfirmToggle] = useState<any>(null);

  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    phone: '',
    roleName: roleFilter === 'RECEPTIONIST' ? 'RECEPTIONIST' : 'RECEPTIONIST',
    department: 'Front Desk',
    designation: 'Receptionist',
  });

  const [editRole, setEditRole] = useState('RECEPTIONIST');
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (roleFilter !== 'ALL') qs.set('role', roleFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await api.get<{ users: any[] }>(`/users?${qs.toString()}`);
      setUsers(res.users);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load staff.');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/users', form);
      toast.success(`Account created for ${form.fullName}.`);
      setCreateOpen(false);
      setForm({
        fullName: '',
        username: '',
        email: '',
        password: '',
        phone: '',
        roleName: roleFilter === 'RECEPTIONIST' ? 'RECEPTIONIST' : 'RECEPTIONIST',
        department: 'Front Desk',
        designation: 'Receptionist',
      });
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to create account.');
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      await api.patch(`/users/${editingUser.id}`, {
        fullName: editName,
        phone: editPhone,
        roleName: editRole,
      });
      toast.success('Staff account updated.');
      setEditingUser(null);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Update failed.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUser) return;
    try {
      await api.post(`/users/${resetUser.id}/reset-password`, { newPassword });
      toast.success('Password reset successfully.');
      setResetUser(null);
      setNewPassword('');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Reset failed.');
    }
  };

  const handleToggleActive = async () => {
    if (!confirmToggle) return;
    try {
      await api.patch(`/users/${confirmToggle.id}`, { isActive: !confirmToggle.isActive });
      toast.success(`Account ${confirmToggle.isActive ? 'deactivated' : 'activated'}.`);
      setConfirmToggle(null);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Operation failed.');
    }
  };

  const columns: Column<any>[] = [
    {
      key: 'code',
      header: 'Staff ID',
      render: (u) => (
        <span className="font-bold text-[#164B36]">{u.staffProfile?.staffCode || '—'}</span>
      ),
    },
    {
      key: 'name',
      header: 'Name & Email',
      render: (u) => (
        <div>
          <div className="font-semibold">{u.fullName}</div>
          <div className="text-xs text-[#80664A]">{u.email} • @{u.username}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Assigned Role',
      render: (u) => (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#F8F5EC] border border-[#E5DEC9] text-[#164B36]">
          {u.role.name}
        </span>
      ),
    },
    { key: 'phone', header: 'Phone', render: (u) => u.phone || '—' },
    { key: 'login', header: 'Last Login', render: (u) => formatDateTime(u.lastLoginAt) },
    {
      key: 'status',
      header: 'Status',
      render: (u) => <StatusBadge status={u.isActive ? 'ACTIVE' : 'CANCELLED'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (u) => (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setEditingUser(u);
              setEditName(u.fullName);
              setEditPhone(u.phone || '');
              setEditRole(u.role.name);
            }}
            className="px-2.5 py-1 rounded-lg bg-[#F8F5EC] text-[#164B36] text-xs font-semibold"
          >
            Edit / Role
          </button>
          <button
            type="button"
            onClick={() => setResetUser(u)}
            className="p-1.5 rounded-lg border border-[#E5DEC9] text-[#80664A]"
            title="Reset Password"
          >
            <KeyRound className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmToggle(u)}
            className={`p-1.5 rounded-lg ${
              u.isActive ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
            }`}
            title={u.isActive ? 'Deactivate Account' : 'Activate Account'}
          >
            {u.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
          </button>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout
      pageTitle={roleFilter === 'RECEPTIONIST' ? 'Receptionists Management' : 'Staff & Role Management'}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchBar value={search} onChange={setSearch} placeholder="Search staff..." className="w-72" />
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4 text-[#C5A45B]" />
            {roleFilter === 'RECEPTIONIST' ? 'Add Receptionist' : 'Create Staff Account'}
          </button>
        </div>

        {loading ? <LoadingSkeleton /> : <DataTable columns={columns} data={users} keyExtractor={(u) => u.id} />}
      </div>

      {/* Create User Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Staff Account">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Full Name *</label>
              <input type="text" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Username *</label>
              <input type="text" required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Email *</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Temporary Password *</label>
              <input type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Role *</label>
              <select
                value={form.roleName}
                onChange={(e) => setForm({ ...form, roleName: e.target.value })}
                className="w-full px-3.5 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm"
              >
                <option value="RECEPTIONIST">Receptionist</option>
                <option value="DOCTOR">Doctor</option>
                <option value="ADMIN">Admin</option>
                <option value="PHARMACIST">Pharmacist</option>
                <option value="THERAPIST">Therapist</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Phone</label>
              <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#C5A45B]" />
              Create Account
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal open={Boolean(editingUser)} onClose={() => setEditingUser(null)} title="Edit Staff & Assign Role" maxWidth="max-w-md">
        <form onSubmit={handleEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Full Name</label>
            <input type="text" required value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Phone</label>
            <input type="text" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Database Role</label>
            <select value={editRole} onChange={(e) => setEditRole(e.target.value)} className="w-full px-3.5 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm">
              <option value="ADMIN">ADMIN</option>
              <option value="RECEPTIONIST">RECEPTIONIST</option>
              <option value="DOCTOR">DOCTOR</option>
              <option value="PHARMACIST">PHARMACIST</option>
              <option value="THERAPIST">THERAPIST</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditingUser(null)} className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold">Update Account</button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal open={Boolean(resetUser)} onClose={() => setResetUser(null)} title={`Reset Password — ${resetUser?.fullName || ''}`} maxWidth="max-w-md">
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">New Password (min 8 chars)</label>
            <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResetUser(null)} className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold">Reset Password</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmToggle)}
        title={confirmToggle?.isActive ? 'Deactivate Account' : 'Activate Account'}
        message={`Are you sure you want to ${confirmToggle?.isActive ? 'deactivate' : 'activate'} ${confirmToggle?.fullName}'s account?`}
        danger={Boolean(confirmToggle?.isActive)}
        onConfirm={handleToggleActive}
        onCancel={() => setConfirmToggle(null)}
      />
    </AdminLayout>
  );
};
