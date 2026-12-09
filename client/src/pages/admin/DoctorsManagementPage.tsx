import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Stethoscope, UserCheck, UserX } from 'lucide-react';
import { AdminLayout } from '../../components/layouts/DashboardShell';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatINR } from '../../lib/format';

const ALL_DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export const DoctorsManagementPage: React.FC = () => {
  const toast = useToast();
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<any>(null);

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    fullName: '',
    qualification: 'BAMS, MD (Ayurveda)',
    specialization: 'Kayachikitsa & Panchakarma',
    experienceYears: 5,
    registrationNumber: '',
    phone: '',
    address: '',
    consultationFee: 600,
    workingDays: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
    workingHoursStart: '09:00',
    workingHoursEnd: '18:00',
    appointmentDuration: 20,
  });

  const load = useCallback(async () => {
    try {
      const res = await api.get<{ doctors: any[] }>('/doctors');
      setDoctors(res.doctors);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load doctors.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleDay = (day: string, list: string[], setter: (next: string[]) => void) => {
    if (list.includes(day)) setter(list.filter((d) => d !== day));
    else setter([...list, day]);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/doctors', form);
      toast.success(`Doctor account and profile created for ${form.fullName}.`);
      setCreateOpen(false);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to add doctor.');
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoc) return;
    try {
      await api.patch(`/doctors/${editingDoc.id}`, {
        fullName: editingDoc.fullName,
        qualification: editingDoc.qualification,
        specialization: editingDoc.specialization,
        experienceYears: Number(editingDoc.experienceYears),
        registrationNumber: editingDoc.registrationNumber,
        phone: editingDoc.phone,
        consultationFee: Number(editingDoc.consultationFee),
        workingDays: editingDoc.workingDays,
        workingHoursStart: editingDoc.workingHoursStart,
        workingHoursEnd: editingDoc.workingHoursEnd,
        appointmentDuration: Number(editingDoc.appointmentDuration),
      });
      toast.success('Doctor profile & availability updated.');
      setEditingDoc(null);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update doctor.');
    }
  };

  const toggleActive = async (doc: any) => {
    try {
      await api.patch(`/doctors/${doc.id}`, { isActive: !doc.isActive });
      toast.success(`${doc.fullName} is now ${doc.isActive ? 'inactive' : 'active'}.`);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Operation failed.');
    }
  };

  return (
    <AdminLayout pageTitle="Doctor Management & Availability">
      <div className="space-y-5">
        <div className="flex justify-between items-center">
          <p className="text-sm text-[#80664A]">
            Manage Ayurvedic physicians, credentials, consultation fees, and working hours.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4 text-[#C5A45B]" />
            Add Doctor
          </button>
        </div>

        {loading ? (
          <LoadingSkeleton />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {doctors.map((d) => (
              <div
                key={d.id}
                className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#164B36] text-[#C5A45B] flex items-center justify-center">
                      <Stethoscope className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-xl font-bold text-[#164B36]">{d.fullName}</h3>
                        <span className="text-xs font-bold text-[#80664A]">({d.doctorCode})</span>
                      </div>
                      <p className="text-xs text-[#5B6B62]">
                        {d.qualification} • {d.specialization}
                      </p>
                      <p className="text-xs text-[#80664A]">
                        {d.experienceYears} yrs exp • Reg: {d.registrationNumber || '—'}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={d.isActive ? 'ACTIVE' : 'CANCELLED'} />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[#F8F5EC] p-3.5 rounded-xl text-xs">
                  <div>
                    <span className="text-[#80664A]">Fee:</span>{' '}
                    <strong className="text-[#164B36]">{formatINR(d.consultationFee)}</strong>
                  </div>
                  <div>
                    <span className="text-[#80664A]">Hours:</span>{' '}
                    <strong>{d.workingHoursStart} - {d.workingHoursEnd}</strong>
                  </div>
                  <div>
                    <span className="text-[#80664A]">Slot:</span>{' '}
                    <strong>{d.appointmentDuration} min</strong>
                  </div>
                  <div>
                    <span className="text-[#80664A]">Appointments:</span>{' '}
                    <strong>{d._count?.appointments ?? 0}</strong>
                  </div>
                  <div>
                    <span className="text-[#80664A]">Consultations:</span>{' '}
                    <strong>{d._count?.consultations ?? 0}</strong>
                  </div>
                  <div>
                    <span className="text-[#80664A]">Days:</span>{' '}
                    <strong>{d.workingDays.join(', ')}</strong>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingDoc({ ...d })}
                    className="px-3.5 py-1.5 rounded-xl bg-[#F8F5EC] border border-[#E5DEC9] text-xs font-semibold text-[#164B36]"
                  >
                    Edit Profile & Schedule
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(d)}
                    className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-semibold ${
                      d.isActive ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {d.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                    {d.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Doctor Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Ayurvedic Doctor" maxWidth="max-w-2xl">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Full Name *</label>
              <input type="text" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Username *</label>
              <input type="text" required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Email *</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Login Password *</label>
              <input type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Qualification *</label>
              <input type="text" required value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Specialization *</label>
              <input type="text" required value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Phone *</label>
              <input type="text" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Registration No.</label>
              <input type="text" value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Consultation Fee (₹)</label>
              <input type="number" value={form.consultationFee} onChange={(e) => setForm({ ...form, consultationFee: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Slot Duration (min)</label>
              <input type="number" value={form.appointmentDuration} onChange={(e) => setForm({ ...form, appointmentDuration: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Working Days</label>
            <div className="flex flex-wrap gap-2">
              {ALL_DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day, form.workingDays, (wd) => setForm({ ...form, workingDays: wd }))}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    form.workingDays.includes(day) ? 'bg-[#164B36] text-white' : 'bg-[#F8F5EC] text-[#80664A]'
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold">Create Doctor</button>
          </div>
        </form>
      </Modal>

      {/* Edit Doctor Modal */}
      <Modal open={Boolean(editingDoc)} onClose={() => setEditingDoc(null)} title="Edit Doctor & Availability">
        {editingDoc && (
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Full Name</label>
                <input type="text" value={editingDoc.fullName} onChange={(e) => setEditingDoc({ ...editingDoc, fullName: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Consultation Fee (₹)</label>
                <input type="number" value={editingDoc.consultationFee} onChange={(e) => setEditingDoc({ ...editingDoc, consultationFee: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Working Start</label>
                <input type="time" value={editingDoc.workingHoursStart} onChange={(e) => setEditingDoc({ ...editingDoc, workingHoursStart: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Working End</label>
                <input type="time" value={editingDoc.workingHoursEnd} onChange={(e) => setEditingDoc({ ...editingDoc, workingHoursEnd: e.target.value })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Slot Duration (min)</label>
                <input type="number" value={editingDoc.appointmentDuration} onChange={(e) => setEditingDoc({ ...editingDoc, appointmentDuration: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Working Days</label>
              <div className="flex flex-wrap gap-2">
                {ALL_DAYS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() =>
                      toggleDay(day, editingDoc.workingDays, (wd) =>
                        setEditingDoc({ ...editingDoc, workingDays: wd })
                      )
                    }
                    className={`px-3 py-1 rounded-lg text-xs font-bold ${
                      editingDoc.workingDays.includes(day) ? 'bg-[#164B36] text-white' : 'bg-[#F8F5EC] text-[#80664A]'
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingDoc(null)} className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold">Save Changes</button>
            </div>
          </form>
        )}
      </Modal>
    </AdminLayout>
  );
};
