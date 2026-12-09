import React, { useEffect, useState } from 'react';
import { Download, Save } from 'lucide-react';
import { AdminLayout } from '../../components/layouts/DashboardShell';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';

export const ClinicSettingsPage: React.FC = () => {
  const { refreshMe } = useAuth();
  const toast = useToast();
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get<{ settings: any }>('/settings')
      .then((res) => setSettings(res.settings))
      .catch((err) => toast.error(err instanceof ApiError ? err.message : 'Failed to load settings.'))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.patch<{ settings: any }>('/settings', {
        clinicName: settings.clinicName,
        tagline: settings.tagline,
        address: settings.address,
        phone: settings.phone,
        email: settings.email,
        website: settings.website,
        appointmentDuration: Number(settings.appointmentDuration),
        workingHoursStart: settings.workingHoursStart,
        workingHoursEnd: settings.workingHoursEnd,
        breakStart: settings.breakStart,
        breakEnd: settings.breakEnd,
        invoicePrefix: settings.invoicePrefix,
        taxRatePercent: Number(settings.taxRatePercent),
        currencyCode: settings.currencyCode,
        currencySymbol: settings.currencySymbol,
        prescriptionHeader: settings.prescriptionHeader,
        prescriptionFooter: settings.prescriptionFooter,
        minPasswordLength: Number(settings.minPasswordLength),
        sessionTimeoutMinutes: Number(settings.sessionTimeoutMinutes),
      });
      setSettings(res.settings);
      await refreshMe();
      toast.success('Clinic settings saved.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout pageTitle="Clinic & System Settings">
      {loading || !settings ? (
        <LoadingSkeleton />
      ) : (
        <form onSubmit={handleSave} className="max-w-4xl space-y-6">
          <div className="bg-white rounded-2xl border border-[#E5DEC9] p-6 shadow-sm space-y-4">
            <h3 className="font-display text-xl font-bold text-[#164B36]">Clinic Identity</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Clinic Name</label>
                <input type="text" value={settings.clinicName} onChange={(e) => setSettings({ ...settings, clinicName: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Tagline</label>
                <input type="text" value={settings.tagline} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Phone</label>
                <input type="text" value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Email</label>
                <input type="email" value={settings.email} onChange={(e) => setSettings({ ...settings, email: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Address</label>
                <input type="text" value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5DEC9] p-6 shadow-sm space-y-4">
            <h3 className="font-display text-xl font-bold text-[#164B36]">Appointment & Billing Preferences</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Default Slot (min)</label>
                <input type="number" value={settings.appointmentDuration} onChange={(e) => setSettings({ ...settings, appointmentDuration: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Working Start</label>
                <input type="time" value={settings.workingHoursStart} onChange={(e) => setSettings({ ...settings, workingHoursStart: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Working End</label>
                <input type="time" value={settings.workingHoursEnd} onChange={(e) => setSettings({ ...settings, workingHoursEnd: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Invoice Prefix</label>
                <input type="text" value={settings.invoicePrefix} onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Default Tax (%)</label>
                <input type="number" step="0.1" value={settings.taxRatePercent} onChange={(e) => setSettings({ ...settings, taxRatePercent: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Currency</label>
                <input type="text" value={`${settings.currencyCode} (${settings.currencySymbol})`} readOnly className="w-full px-3.5 py-2 bg-[#F8F5EC] border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5DEC9] p-6 shadow-sm space-y-4">
            <h3 className="font-display text-xl font-bold text-[#164B36]">Prescription & Security Policy</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Prescription Header</label>
                <input type="text" value={settings.prescriptionHeader} onChange={(e) => setSettings({ ...settings, prescriptionHeader: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Prescription Footer</label>
                <input type="text" value={settings.prescriptionFooter} onChange={(e) => setSettings({ ...settings, prescriptionFooter: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Min Password Length</label>
                <input type="number" value={settings.minPasswordLength} onChange={(e) => setSettings({ ...settings, minPasswordLength: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Session Timeout (min)</label>
                <input type="number" value={settings.sessionTimeoutMinutes} onChange={(e) => setSettings({ ...settings, sessionTimeoutMinutes: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <a
              href="/api/settings/backup"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#164B36] text-[#164B36] text-xs font-semibold bg-white"
            >
              <Download className="w-4 h-4" />
              Download System Backup Snapshot
            </a>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-sm font-semibold"
            >
              <Save className="w-4 h-4 text-[#C5A45B]" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}
    </AdminLayout>
  );
};
