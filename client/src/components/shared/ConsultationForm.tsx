import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, ApiError } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

const consultationSchema = z.object({
  patientId: z.string().min(1, 'Please select a patient'),
  appointmentId: z.string().optional().nullable(),
  chiefComplaints: z.string().trim().min(2, 'Chief complaints are required'),
  symptoms: z.string().trim().min(2, 'Symptoms are required'),
  symptomDuration: z.string().optional(),
  relevantMedicalHistory: z.string().optional(),
  examinationFindings: z.string().optional(),
  prakritiAssessment: z.string().optional(),
  vataAssessment: z.string().optional(),
  pittaAssessment: z.string().optional(),
  kaphaAssessment: z.string().optional(),
  diagnosis: z.string().optional(),
  clinicalNotes: z.string().optional(),
  treatmentRecommendations: z.string().optional(),
  dietaryAdvice: z.string().optional(),
  lifestyleRecommendations: z.string().optional(),
  followUpInstructions: z.string().optional(),
  followUpDate: z.string().optional(),
});

type ConsultationValues = z.infer<typeof consultationSchema>;

interface ConsultationFormProps {
  patients: Array<{ id: string; patientCode: string; fullName: string }>;
  initialPatientId?: string;
  initialAppointmentId?: string;
  editingConsultation?: any;
  onSaved: (consultation: any) => void;
}

export const ConsultationForm: React.FC<ConsultationFormProps> = ({
  patients,
  initialPatientId,
  initialAppointmentId,
  editingConsultation,
  onSaved,
}) => {
  const toast = useToast();
  const [submitStatus, setSubmitStatus] = useState<'DRAFT' | 'FINALIZED'>('DRAFT');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ConsultationValues>({
    resolver: zodResolver(consultationSchema),
    defaultValues: {
      patientId: initialPatientId || editingConsultation?.patientId || '',
      appointmentId: initialAppointmentId || editingConsultation?.appointmentId || '',
      chiefComplaints: editingConsultation?.chiefComplaints || '',
      symptoms: editingConsultation?.symptoms || '',
      symptomDuration: editingConsultation?.symptomDuration || '',
      relevantMedicalHistory: editingConsultation?.relevantMedicalHistory || '',
      examinationFindings: editingConsultation?.examinationFindings || '',
      prakritiAssessment: editingConsultation?.prakritiAssessment || '',
      vataAssessment: editingConsultation?.vataAssessment || '',
      pittaAssessment: editingConsultation?.pittaAssessment || '',
      kaphaAssessment: editingConsultation?.kaphaAssessment || '',
      diagnosis: editingConsultation?.diagnosis || '',
      clinicalNotes: editingConsultation?.clinicalNotes || '',
      treatmentRecommendations: editingConsultation?.treatmentRecommendations || '',
      dietaryAdvice: editingConsultation?.dietaryAdvice || '',
      lifestyleRecommendations: editingConsultation?.lifestyleRecommendations || '',
      followUpInstructions: editingConsultation?.followUpInstructions || '',
      followUpDate: editingConsultation?.followUpDate
        ? editingConsultation.followUpDate.slice(0, 10)
        : '',
    },
  });

  useEffect(() => {
    if (initialPatientId || editingConsultation) {
      reset({
        patientId: initialPatientId || editingConsultation?.patientId || '',
        appointmentId: initialAppointmentId || editingConsultation?.appointmentId || '',
        chiefComplaints: editingConsultation?.chiefComplaints || '',
        symptoms: editingConsultation?.symptoms || '',
        symptomDuration: editingConsultation?.symptomDuration || '',
        relevantMedicalHistory: editingConsultation?.relevantMedicalHistory || '',
        examinationFindings: editingConsultation?.examinationFindings || '',
        prakritiAssessment: editingConsultation?.prakritiAssessment || '',
        vataAssessment: editingConsultation?.vataAssessment || '',
        pittaAssessment: editingConsultation?.pittaAssessment || '',
        kaphaAssessment: editingConsultation?.kaphaAssessment || '',
        diagnosis: editingConsultation?.diagnosis || '',
        clinicalNotes: editingConsultation?.clinicalNotes || '',
        treatmentRecommendations: editingConsultation?.treatmentRecommendations || '',
        dietaryAdvice: editingConsultation?.dietaryAdvice || '',
        lifestyleRecommendations: editingConsultation?.lifestyleRecommendations || '',
        followUpInstructions: editingConsultation?.followUpInstructions || '',
        followUpDate: editingConsultation?.followUpDate
          ? editingConsultation.followUpDate.slice(0, 10)
          : '',
      });
    }
  }, [initialPatientId, initialAppointmentId, editingConsultation, reset]);

  const submitWithStatus = (status: 'DRAFT' | 'FINALIZED') => {
    setSubmitStatus(status);
    return handleSubmit(async (values) => {
      try {
        const payload = {
          ...values,
          appointmentId: values.appointmentId || null,
          followUpDate: values.followUpDate || null,
          status,
        };
        const res = editingConsultation
          ? await api.patch<{ consultation: any }>(`/consultations/${editingConsultation.id}`, payload)
          : await api.post<{ consultation: any }>('/consultations', payload);
        toast.success(
          status === 'FINALIZED'
            ? 'Consultation finalized and saved to patient record.'
            : 'Consultation saved as draft.'
        );
        onSaved(res.consultation);
      } catch (err) {
        toast.error(err instanceof ApiError ? err.message : 'Failed to save consultation.');
      }
    })();
  };

  return (
    <form className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Patient *
          </label>
          <select
            {...register('patientId')}
            disabled={Boolean(editingConsultation)}
            className="w-full px-3.5 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
          >
            <option value="">Select patient...</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} ({p.patientCode})
              </option>
            ))}
          </select>
          {errors.patientId && <p className="text-xs text-red-600 mt-1">{errors.patientId.message}</p>}
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Duration of Symptoms
          </label>
          <input
            type="text"
            placeholder="e.g., 3 weeks"
            {...register('symptomDuration')}
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Chief Complaints *
          </label>
          <textarea
            rows={2}
            {...register('chiefComplaints')}
            placeholder="Primary reasons for visit..."
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
          {errors.chiefComplaints && (
            <p className="text-xs text-red-600 mt-1">{errors.chiefComplaints.message}</p>
          )}
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Symptoms *
          </label>
          <textarea
            rows={2}
            {...register('symptoms')}
            placeholder="Observed symptoms..."
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
          {errors.symptoms && (
            <p className="text-xs text-red-600 mt-1">{errors.symptoms.message}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Relevant Medical History
          </label>
          <textarea
            rows={2}
            {...register('relevantMedicalHistory')}
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Examination Findings (Nadi / Ashtavidha Pariksha)
          </label>
          <textarea
            rows={2}
            {...register('examinationFindings')}
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
      </div>

      {/* Dosha & Prakriti Assessment */}
      <div className="bg-[#F8F5EC] rounded-2xl p-4 border border-[#E5DEC9] space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#164B36]">
          Ayurvedic Prakriti & Dosha Assessment
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#80664A] mb-1">Prakriti</label>
            <input
              type="text"
              placeholder="e.g., Vata-Pitta"
              {...register('prakritiAssessment')}
              className="w-full px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#80664A] mb-1">Vata Assessment</label>
            <input
              type="text"
              placeholder="Balanced / Elevated"
              {...register('vataAssessment')}
              className="w-full px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#80664A] mb-1">Pitta Assessment</label>
            <input
              type="text"
              placeholder="Balanced / Aggravated"
              {...register('pittaAssessment')}
              className="w-full px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#80664A] mb-1">Kapha Assessment</label>
            <input
              type="text"
              placeholder="Balanced / Depleted"
              {...register('kaphaAssessment')}
              className="w-full px-3 py-2 bg-white border border-[#E5DEC9] rounded-xl text-sm"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Ayurvedic Diagnosis
          </label>
          <input
            type="text"
            placeholder="Physician diagnosis..."
            {...register('diagnosis')}
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Follow-up Date
          </label>
          <input
            type="date"
            {...register('followUpDate')}
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
          Clinical Notes
        </label>
        <textarea
          rows={2}
          {...register('clinicalNotes')}
          className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Treatment Recommendations
          </label>
          <textarea
            rows={2}
            {...register('treatmentRecommendations')}
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Dietary Advice (Pathya)
          </label>
          <textarea
            rows={2}
            {...register('dietaryAdvice')}
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
            Lifestyle & Dinacharya
          </label>
          <textarea
            rows={2}
            {...register('lifestyleRecommendations')}
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
          Follow-up Instructions
        </label>
        <input
          type="text"
          {...register('followUpInstructions')}
          className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
        />
      </div>

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => submitWithStatus('DRAFT')}
          className="px-4 py-2.5 rounded-xl border border-[#164B36] text-[#164B36] text-sm font-semibold hover:bg-[#F8F5EC]"
        >
          {isSubmitting && submitStatus === 'DRAFT' ? 'Saving...' : 'Save as Draft'}
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => submitWithStatus('FINALIZED')}
          className="px-5 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-sm font-semibold"
        >
          {isSubmitting && submitStatus === 'FINALIZED' ? 'Finalizing...' : 'Finalize Consultation'}
        </button>
      </div>
    </form>
  );
};
