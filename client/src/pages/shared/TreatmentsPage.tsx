import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus, Sparkles } from 'lucide-react';
import {
  AdminLayout,
  DoctorLayout,
  ReceptionistLayout,
} from '../../components/layouts/DashboardShell';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDate, formatINR } from '../../lib/format';

export const TreatmentsPage: React.FC = () => {
  const { user, lastRealtimeEvent } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<'plans' | 'catalog'>('plans');
  const [catalog, setCatalog] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [therapists, setTherapists] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);

  const [planForm, setPlanForm] = useState({
    patientId: '',
    treatmentId: '',
    treatmentName: '',
    treatmentDescription: '',
    numberOfSessions: 5,
    sessionFrequency: 'Daily',
    startDate: new Date().toISOString().slice(0, 10),
    instructions: '',
    assignedTherapistId: '',
  });

  const [catForm, setCatForm] = useState({
    name: '',
    category: 'Panchakarma',
    description: '',
    durationMinutes: 45,
    price: 1500,
  });

  const Layout =
    user?.role === 'ADMIN'
      ? AdminLayout
      : user?.role === 'DOCTOR'
        ? DoctorLayout
        : ReceptionistLayout;

  const load = useCallback(async () => {
    try {
      const [cRes, pRes, patRes, thRes] = await Promise.all([
        api.get<{ treatments: any[] }>('/treatments/catalog'),
        api.get<{ plans: any[] }>('/treatments/plans'),
        api.get<{ patients: any[] }>('/patients?limit=100'),
        api.get<{ therapists: any[] }>('/treatments/therapists'),
      ]);
      setCatalog(cRes.treatments);
      setPlans(pRes.plans);
      setPatients(patRes.patients);
      setTherapists(thRes.therapists);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load treatments.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (lastRealtimeEvent) load();
  }, [lastRealtimeEvent, load]);

  const handleSelectTreatment = (tid: string) => {
    const found = catalog.find((t) => t.id === tid);
    setPlanForm((prev) => ({
      ...prev,
      treatmentId: tid,
      treatmentName: found ? found.name : prev.treatmentName,
      treatmentDescription: found ? found.description : prev.treatmentDescription,
    }));
  };

  const createPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/treatments/plans', {
        ...planForm,
        treatmentId: planForm.treatmentId || null,
        assignedTherapistId: planForm.assignedTherapistId || null,
      });
      toast.success('Treatment plan & therapy sessions scheduled.');
      setPlanModalOpen(false);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to create treatment plan.');
    }
  };

  const createCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/treatments/catalog', catForm);
      toast.success('Treatment added to clinic catalog.');
      setCatalogModalOpen(false);
      setCatForm({ name: '', category: 'Panchakarma', description: '', durationMinutes: 45, price: 1500 });
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to add treatment.');
    }
  };

  const updateSessionStatus = async (sessionId: string, status: string) => {
    try {
      await api.patch(`/treatments/sessions/${sessionId}`, { status });
      toast.success(`Session marked ${status}.`);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update session.');
    }
  };

  return (
    <Layout pageTitle="Ayurvedic Treatments & Panchakarma">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-white border border-[#E5DEC9] p-1">
            <button
              type="button"
              onClick={() => setTab('plans')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                tab === 'plans' ? 'bg-[#164B36] text-white' : 'text-[#80664A]'
              }`}
            >
              Patient Treatment Plans ({plans.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('catalog')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
                tab === 'catalog' ? 'bg-[#164B36] text-white' : 'text-[#80664A]'
              }`}
            >
              Therapy Catalogue ({catalog.length})
            </button>
          </div>

          <div className="flex gap-2">
            {user?.role === 'ADMIN' && (
              <button
                type="button"
                onClick={() => setCatalogModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#164B36] text-[#164B36] text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                Add Therapy Service
              </button>
            )}
            <button
              type="button"
              onClick={() => setPlanModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#164B36] text-white text-xs font-semibold"
            >
              <Sparkles className="w-4 h-4 text-[#C5A45B]" />
              New Treatment Plan
            </button>
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton />
        ) : tab === 'catalog' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {catalog.map((t) => (
              <div
                key={t.id}
                className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F8F5EC] text-[#80664A]">
                      {t.category}
                    </span>
                    <span className="font-bold text-[#164B36]">{formatINR(t.price)}</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#164B36] mt-2">{t.name}</h3>
                  <p className="text-xs text-[#5B6B62] mt-1">{t.description}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#F0ECE0] flex items-center justify-between text-xs text-[#80664A]">
                  <span>{t.treatmentCode}</span>
                  <span>{t.durationMinutes} mins / session</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="bg-white rounded-2xl border border-[#E5DEC9] p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-xl font-bold text-[#164B36]">
                        {plan.treatmentName}
                      </h3>
                      <span className="text-xs font-bold text-[#80664A]">({plan.planCode})</span>
                    </div>
                    <p className="text-xs text-[#5B6B62]">
                      Patient: <strong>{plan.patient.fullName}</strong> ({plan.patient.patientCode}) •
                      Doctor: {plan.doctor.fullName} • {plan.numberOfSessions} sessions ({plan.sessionFrequency})
                    </p>
                  </div>
                  <StatusBadge status={plan.status} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {plan.sessions.map((s: any) => (
                    <div
                      key={s.id}
                      className="p-3 rounded-xl bg-[#F8F5EC] border border-[#E5DEC9] text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between font-bold text-[#164B36]">
                        <span>Session #{s.sessionNumber}</span>
                        <StatusBadge status={s.status} />
                      </div>
                      <div className="text-[#5B6B62]">
                        {formatDate(s.scheduledDate)} • {s.scheduledTime}
                      </div>
                      <div className="text-[#80664A]">Therapist: {s.therapistName || 'Assigned Staff'}</div>
                      {s.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => updateSessionStatus(s.id, 'COMPLETED')}
                          className="w-full mt-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#164B36] text-white text-[11px] font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Completed
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Treatment Plan Modal */}
      <Modal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title="Schedule Ayurvedic Treatment Plan"
      >
        <form onSubmit={createPlan} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Patient *</label>
              <select
                required
                value={planForm.patientId}
                onChange={(e) => setPlanForm({ ...planForm, patientId: e.target.value })}
                className="w-full px-3 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
              >
                <option value="">Select patient...</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} ({p.patientCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                Select Therapy Package
              </label>
              <select
                value={planForm.treatmentId}
                onChange={(e) => handleSelectTreatment(e.target.value)}
                className="w-full px-3 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
              >
                <option value="">Custom therapy...</option>
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatINR(c.price)})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                Treatment Name *
              </label>
              <input
                type="text"
                required
                value={planForm.treatmentName}
                onChange={(e) => setPlanForm({ ...planForm, treatmentName: e.target.value })}
                className="w-full px-3 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                Number of Sessions *
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={planForm.numberOfSessions}
                onChange={(e) => setPlanForm({ ...planForm, numberOfSessions: Number(e.target.value) })}
                className="w-full px-3 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                Session Frequency
              </label>
              <select
                value={planForm.sessionFrequency}
                onChange={(e) => setPlanForm({ ...planForm, sessionFrequency: e.target.value })}
                className="w-full px-3 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
              >
                <option value="Daily">Daily</option>
                <option value="Alternate Days">Alternate Days</option>
                <option value="Weekly">Weekly</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Start Date</label>
              <input
                type="date"
                value={planForm.startDate}
                onChange={(e) => setPlanForm({ ...planForm, startDate: e.target.value })}
                className="w-full px-3 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                Assigned Therapist
              </label>
              <select
                value={planForm.assignedTherapistId}
                onChange={(e) => setPlanForm({ ...planForm, assignedTherapistId: e.target.value })}
                className="w-full px-3 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
              >
                <option value="">Default Clinic Therapist</option>
                {therapists.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
              Instructions
            </label>
            <textarea
              rows={2}
              value={planForm.instructions}
              onChange={(e) => setPlanForm({ ...planForm, instructions: e.target.value })}
              className="w-full px-3 py-2 border border-[#E5DEC9] rounded-xl text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPlanModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold"
            >
              Create Treatment Plan
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Catalog Service Modal (Admin) */}
      <Modal
        open={catalogModalOpen}
        onClose={() => setCatalogModalOpen(false)}
        title="Add Ayurvedic Therapy Service"
      >
        <form onSubmit={createCatalogItem} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Therapy Name *</label>
            <input
              type="text"
              required
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Category</label>
              <input
                type="text"
                required
                value={catForm.category}
                onChange={(e) => setCatForm({ ...catForm, category: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Duration (min)</label>
              <input
                type="number"
                value={catForm.durationMinutes}
                onChange={(e) => setCatForm({ ...catForm, durationMinutes: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Price (₹)</label>
              <input
                type="number"
                value={catForm.price}
                onChange={(e) => setCatForm({ ...catForm, price: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Description *</label>
            <textarea
              rows={2}
              required
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCatalogModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold"
            >
              Save Service
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
};
