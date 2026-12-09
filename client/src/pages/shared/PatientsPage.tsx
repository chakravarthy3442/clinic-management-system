import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Eye,
  Edit3,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  CalendarPlus,
  Download,
  Users,
} from 'lucide-react';
import {
  AdminLayout,
  DoctorLayout,
  ReceptionistLayout,
} from '../../components/layouts/DashboardShell';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { FilterPanel } from '../../components/ui/FilterPanel';
import { Modal } from '../../components/ui/Modal';
import { SearchBar } from '../../components/ui/SearchBar';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { PatientProfileView } from '../../components/shared/PatientProfileView';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDate, humanizeEnum } from '../../lib/format';

export const PatientsPage: React.FC = () => {
  const { user, lastRealtimeEvent } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [patients, setPatients] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [viewingId, setViewingId] = useState<string | null>(null);
  const [editingPatient, setEditingPatient] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    altPhone: '',
    email: '',
    address: '',
    emergencyContact: '',
    bloodGroup: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const Layout =
    user?.role === 'ADMIN'
      ? AdminLayout
      : user?.role === 'DOCTOR'
        ? DoctorLayout
        : ReceptionistLayout;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (dateFrom) qs.set('dateFrom', dateFrom);
      if (dateTo) qs.set('dateTo', dateTo);
      qs.set('page', String(page));
      qs.set('limit', '12');

      const res = await api.get<{ patients: any[]; pagination: any }>(`/patients?${qs.toString()}`);
      setPatients(res.patients);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load patients.');
    } finally {
      setLoading(false);
    }
  }, [search, dateFrom, dateTo, page, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (lastRealtimeEvent?.type === 'patient:created' || lastRealtimeEvent?.type === 'patient:updated') {
      load();
    }
  }, [lastRealtimeEvent, load]);

  const openEdit = (p: any) => {
    setEditingPatient(p);
    setEditForm({
      fullName: p.fullName || '',
      phone: p.phone || '',
      altPhone: p.altPhone || '',
      email: p.email || '',
      address: p.address || '',
      emergencyContact: p.emergencyContact || '',
      bloodGroup: p.bloodGroup || '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPatient) return;
    setSavingEdit(true);
    try {
      await api.patch(`/patients/${editingPatient.id}`, editForm);
      toast.success('Patient details updated.');
      setEditingPatient(null);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update patient.');
    } finally {
      setSavingEdit(false);
    }
  };

  const exportPatientsCsv = () => {
    const header = ['Patient ID', 'Full Name', 'Age', 'Gender', 'Phone', 'Blood Group', 'Registration Date'];
    const rows = patients.map((p) => [
      p.patientCode,
      `"${String(p.fullName).replace(/"/g, '""')}"`,
      p.age,
      p.gender,
      p.phone,
      p.bloodGroup || '',
      formatDate(p.registrationDate),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sree-priya-patients-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns: Column<any>[] = [
    {
      key: 'code',
      header: 'Patient ID',
      render: (p) => (
        <span className="inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#F8F5EC] border border-[#E5DEC9] font-bold text-xs text-[#164B36]">
          {p.patientCode}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Patient Name',
      render: (p) => (
        <div>
          <div className="font-semibold text-[#164B36]">{p.fullName}</div>
          {p.bloodGroup && (
            <div className="text-[11px] text-[#80664A]">Blood Group: {p.bloodGroup}</div>
          )}
        </div>
      ),
    },
    { key: 'age', header: 'Age', render: (p) => `${p.age} yrs` },
    { key: 'gender', header: 'Gender', render: (p) => humanizeEnum(p.gender) },
    { key: 'phone', header: 'Phone', render: (p) => p.phone },
    { key: 'reg', header: 'Registration Date', render: (p) => formatDate(p.registrationDate) },
    {
      key: 'actions',
      header: 'Actions',
      render: (p) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setViewingId(p.id);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8F5EC] hover:bg-[#EDE7D5] text-xs font-semibold text-[#164B36]"
          >
            <Eye className="w-3.5 h-3.5" />
            Profile
          </button>
          {(user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN') && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openEdit(p);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5DEC9] hover:border-[#164B36] text-xs font-semibold text-[#80664A]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(
                    user.role === 'ADMIN'
                      ? `/admin/appointments?patientId=${p.id}`
                      : `/receptionist/book-appointment?patientId=${p.id}`
                  );
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
                title="Book Appointment"
              >
                <CalendarPlus className="w-3.5 h-3.5 text-[#C5A45B]" />
                Book
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <Layout pageTitle={user?.role === 'DOCTOR' ? 'All My Patients' : 'Patient Directory'}>
      <div className="space-y-5">
        {/* Top Summary & Action Bar */}
        <div className="bg-white rounded-2xl border border-[#E5DEC9] p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#164B36]/10 text-[#164B36]">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#80664A]">
                Central Patient Registry
              </div>
              <div className="text-sm text-[#1D2B24]">
                Showing <strong>{patients.length}</strong> of{' '}
                <strong className="text-[#164B36]">{pagination.total}</strong> registered patients
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SearchBar
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search Patient ID, Name, or Phone..."
              className="w-full sm:w-80"
            />
            {patients.length > 0 && (
              <button
                type="button"
                onClick={exportPatientsCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E5DEC9] bg-white hover:bg-[#F8F5EC] text-xs font-semibold text-[#164B36]"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            )}
            {(user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN') && (
              <button
                type="button"
                onClick={() =>
                  navigate(
                    user.role === 'ADMIN'
                      ? '/admin/register-patient'
                      : '/receptionist/register-patient'
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-xs font-semibold shadow-sm"
              >
                <UserPlus className="w-4 h-4 text-[#C5A45B]" />
                Register New Patient
              </button>
            )}
          </div>
        </div>

        <FilterPanel>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#80664A] mb-1">
              Registered From
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 border border-[#E5DEC9] rounded-xl text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#80664A] mb-1">
              Registered To
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 border border-[#E5DEC9] rounded-xl text-xs"
            />
          </div>
          {(dateFrom || dateTo || search) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
                setSearch('');
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[#80664A] hover:text-[#164B36]"
            >
              Clear Filters
            </button>
          )}
        </FilterPanel>

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={patients}
              keyExtractor={(p) => p.id}
              onRowClick={(p) => setViewingId(p.id)}
              emptyTitle="No matching patients"
              emptyDescription="Try searching by Patient ID, full name, or phone number."
            />

            <div className="flex items-center justify-between text-xs text-[#80664A]">
              <span>
                Total: <strong className="text-[#164B36]">{pagination.total}</strong> patients
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-2 rounded-xl bg-white border border-[#E5DEC9] disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span>
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-2 rounded-xl bg-white border border-[#E5DEC9] disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <Modal
        open={Boolean(viewingId)}
        onClose={() => setViewingId(null)}
        title="Patient Profile"
        subtitle="Integrated Clinic Record"
        maxWidth="max-w-4xl"
      >
        {viewingId && (
          <PatientProfileView
            patientId={viewingId}
            onStartConsultation={
              user?.role === 'DOCTOR'
                ? (p) => {
                    setViewingId(null);
                    navigate(`/doctor/consultations?patientId=${p.id}`);
                  }
                : undefined
            }
          />
        )}
      </Modal>

      <Modal
        open={Boolean(editingPatient)}
        onClose={() => setEditingPatient(null)}
        title="Edit Patient Contact Details"
        subtitle={editingPatient?.patientCode}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#80664A] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={editForm.fullName}
                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#80664A] mb-1">Phone</label>
              <input
                type="text"
                required
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#80664A] mb-1">Alternative Phone</label>
              <input
                type="text"
                value={editForm.altPhone}
                onChange={(e) => setEditForm({ ...editForm, altPhone: e.target.value })}
                className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#80664A] mb-1">Email</label>
              <input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#80664A] mb-1">Emergency Contact</label>
              <input
                type="text"
                required
                value={editForm.emergencyContact}
                onChange={(e) => setEditForm({ ...editForm, emergencyContact: e.target.value })}
                className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#80664A] mb-1">Blood Group</label>
              <input
                type="text"
                value={editForm.bloodGroup}
                onChange={(e) => setEditForm({ ...editForm, bloodGroup: e.target.value })}
                className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#80664A] mb-1">Address</label>
            <textarea
              rows={2}
              required
              value={editForm.address}
              onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
              className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingPatient(null)}
              className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold"
            >
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
};
