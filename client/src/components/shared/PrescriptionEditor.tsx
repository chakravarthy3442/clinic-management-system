import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

interface MedRow {
  medicineId?: string;
  medicineName: string;
  ayurvedicFormulation: string;
  dosage: string;
  frequency: string;
  duration: string;
  route: string;
  instructions: string;
}

interface PrescriptionEditorProps {
  patients: Array<{ id: string; patientCode: string; fullName: string }>;
  inventoryMedicines: Array<{ id: string; name: string; ayurvedicCategory: string }>;
  initialPatientId?: string;
  initialConsultationId?: string;
  initialDiagnosis?: string;
  editingPrescription?: any;
  onSaved: (rx: any) => void;
}

const emptyRow = (): MedRow => ({
  medicineId: '',
  medicineName: '',
  ayurvedicFormulation: '',
  dosage: '',
  frequency: '',
  duration: '',
  route: 'Oral',
  instructions: '',
});

export const PrescriptionEditor: React.FC<PrescriptionEditorProps> = ({
  patients,
  inventoryMedicines,
  initialPatientId,
  initialConsultationId,
  initialDiagnosis,
  editingPrescription,
  onSaved,
}) => {
  const toast = useToast();
  const [patientId, setPatientId] = useState(
    initialPatientId || editingPrescription?.patientId || ''
  );
  const [diagnosis, setDiagnosis] = useState(
    initialDiagnosis || editingPrescription?.diagnosis || ''
  );
  const [dietaryRecommendations, setDietaryRecommendations] = useState(
    editingPrescription?.dietaryRecommendations || ''
  );
  const [lifestyleInstructions, setLifestyleInstructions] = useState(
    editingPrescription?.lifestyleInstructions || ''
  );
  const [followUpDate, setFollowUpDate] = useState(
    editingPrescription?.followUpDate ? editingPrescription.followUpDate.slice(0, 10) : ''
  );
  const [doctorNotes, setDoctorNotes] = useState(editingPrescription?.doctorNotes || '');
  const [medicines, setMedicines] = useState<MedRow[]>(
    editingPrescription?.medicines?.length
      ? editingPrescription.medicines.map((m: any) => ({
          medicineId: m.medicineId || '',
          medicineName: m.medicineName,
          ayurvedicFormulation: m.ayurvedicFormulation || '',
          dosage: m.dosage,
          frequency: m.frequency,
          duration: m.duration,
          route: m.route || 'Oral',
          instructions: m.instructions || '',
        }))
      : [emptyRow()]
  );
  const [saving, setSaving] = useState(false);

  const updateRow = (idx: number, patch: Partial<MedRow>) => {
    setMedicines((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const selectInventoryMedicine = (idx: number, medId: string) => {
    const found = inventoryMedicines.find((m) => m.id === medId);
    if (found) {
      updateRow(idx, {
        medicineId: found.id,
        medicineName: found.name,
        ayurvedicFormulation: found.ayurvedicCategory,
      });
    } else {
      updateRow(idx, { medicineId: '' });
    }
  };

  const handleSave = async (status: 'DRAFT' | 'FINALIZED') => {
    if (!patientId) {
      toast.error('Please select a patient.');
      return;
    }
    const validMeds = medicines.filter(
      (m) => m.medicineName.trim() && m.dosage.trim() && m.frequency.trim() && m.duration.trim()
    );
    if (validMeds.length === 0) {
      toast.error('Please complete at least one medicine row (name, dosage, frequency, duration).');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        patientId,
        consultationId: initialConsultationId || editingPrescription?.consultationId || null,
        diagnosis,
        dietaryRecommendations,
        lifestyleInstructions,
        followUpDate: followUpDate || null,
        doctorNotes,
        status,
        medicines: validMeds.map((m) => ({
          ...m,
          medicineId: m.medicineId || null,
        })),
      };

      const res = editingPrescription
        ? await api.patch<{ prescription: any }>(`/prescriptions/${editingPrescription.id}`, payload)
        : await api.post<{ prescription: any }>('/prescriptions', payload);

      toast.success(
        status === 'FINALIZED' ? 'Prescription finalized and saved.' : 'Prescription saved as draft.'
      );
      onSaved(res.prescription);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to save prescription.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Patient *
          </label>
          <select
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            disabled={Boolean(editingPrescription)}
            className="w-full px-3.5 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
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
            Diagnosis
          </label>
          <input
            type="text"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            placeholder="Ayurvedic diagnosis"
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Follow-up Date
          </label>
          <input
            type="date"
            value={followUpDate}
            onChange={(e) => setFollowUpDate(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
      </div>

      {/* Medicine Rows */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#164B36]">
            Prescribed Ayurvedic Medicines
          </h4>
          <button
            type="button"
            onClick={() => setMedicines((prev) => [...prev, emptyRow()])}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8F5EC] border border-[#A8B99B] text-xs font-bold text-[#164B36] hover:bg-[#EDE7D5]"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Medicine
          </button>
        </div>

        {medicines.map((row, idx) => (
          <div
            key={idx}
            className="p-4 rounded-2xl bg-[#F8F5EC]/70 border border-[#E5DEC9] space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#80664A] mb-1">
                  Pick from Pharmacy Inventory (Optional)
                </label>
                <select
                  value={row.medicineId || ''}
                  onChange={(e) => selectInventoryMedicine(idx, e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-xs"
                >
                  <option value="">Custom medicine entry...</option>
                  {inventoryMedicines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.ayurvedicCategory})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#80664A] mb-1">
                  Medicine Name *
                </label>
                <input
                  type="text"
                  value={row.medicineName}
                  onChange={(e) => updateRow(idx, { medicineName: e.target.value })}
                  placeholder="e.g., Ashwagandha Churna"
                  className="w-full px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#80664A] mb-1">
                  Ayurvedic Formulation
                </label>
                <input
                  type="text"
                  value={row.ayurvedicFormulation}
                  onChange={(e) => updateRow(idx, { ayurvedicFormulation: e.target.value })}
                  placeholder="Churna / Kashayam / Tailam"
                  className="w-full px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-bold text-[#80664A] mb-1">Dosage *</label>
                <input
                  type="text"
                  value={row.dosage}
                  onChange={(e) => updateRow(idx, { dosage: e.target.value })}
                  placeholder="1 tsp / 15 ml"
                  className="w-full px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#80664A] mb-1">Frequency *</label>
                <input
                  type="text"
                  value={row.frequency}
                  onChange={(e) => updateRow(idx, { frequency: e.target.value })}
                  placeholder="Twice daily after food"
                  className="w-full px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#80664A] mb-1">Duration *</label>
                <input
                  type="text"
                  value={row.duration}
                  onChange={(e) => updateRow(idx, { duration: e.target.value })}
                  placeholder="30 days"
                  className="w-full px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#80664A] mb-1">Route</label>
                <select
                  value={row.route}
                  onChange={(e) => updateRow(idx, { route: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm"
                >
                  <option value="Oral">Oral</option>
                  <option value="External">External</option>
                  <option value="Nasya">Nasya</option>
                  <option value="Basti">Basti</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={row.instructions}
                  onChange={(e) => updateRow(idx, { instructions: e.target.value })}
                  placeholder="Anupana / notes"
                  className="flex-1 px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm"
                />
                {medicines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setMedicines((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-2 rounded-xl bg-red-50 text-red-700 hover:bg-red-100"
                    aria-label="Remove medicine"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Dietary Recommendations
          </label>
          <textarea
            rows={2}
            value={dietaryRecommendations}
            onChange={(e) => setDietaryRecommendations(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Lifestyle Instructions
          </label>
          <textarea
            rows={2}
            value={lifestyleInstructions}
            onChange={(e) => setLifestyleInstructions(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Doctor's Notes
          </label>
          <textarea
            rows={2}
            value={doctorNotes}
            onChange={(e) => setDoctorNotes(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => handleSave('DRAFT')}
          className="px-4 py-2.5 rounded-xl border border-[#164B36] text-[#164B36] text-sm font-semibold hover:bg-[#F8F5EC]"
        >
          Save Draft
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => handleSave('FINALIZED')}
          className="px-5 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-sm font-semibold"
        >
          Finalize Prescription
        </button>
      </div>
    </div>
  );
};
