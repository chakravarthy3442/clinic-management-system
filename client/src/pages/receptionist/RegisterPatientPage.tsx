import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Printer, UserPlus, AlertTriangle, CalendarPlus } from 'lucide-react';
import { AdminLayout, ReceptionistLayout } from '../../components/layouts/DashboardShell';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDate } from '../../lib/format';

const patientSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  dateOfBirth: z.string().optional(),
  age: z.coerce.number().int().min(0).max(130),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  phone: z.string().trim().min(7, 'Valid phone number is required'),
  altPhone: z.string().optional(),
  email: z.string().email('Enter a valid email').optional().or(z.literal('')),
  address: z.string().trim().min(3, 'Address is required'),
  emergencyContact: z.string().trim().min(5, 'Emergency contact is required'),
  bloodGroup: z.string().optional(),
  registrationDate: z.string().optional(),
});

type PatientFormValues = z.infer<typeof patientSchema>;

export const RegisterPatientPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [duplicates, setDuplicates] = useState<any[]>([]);
  const [registeredPatient, setRegisteredPatient] = useState<any>(null);

  const Layout = user?.role === 'ADMIN' ? AdminLayout : ReceptionistLayout;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PatientFormValues>({
    resolver: zodResolver(patientSchema),
    defaultValues: {
      gender: 'FEMALE',
      registrationDate: new Date().toISOString().slice(0, 10),
    },
  });

  const phoneVal = watch('phone');
  const nameVal = watch('fullName');

  const checkDuplicates = async () => {
    if (!phoneVal || phoneVal.length < 7) return;
    try {
      const res = await api.get<{ duplicates: any[] }>(
        `/patients/check-duplicate?phone=${encodeURIComponent(phoneVal)}&fullName=${encodeURIComponent(nameVal || '')}`
      );
      setDuplicates(res.duplicates);
    } catch {
      // ignore
    }
  };

  const handleDobChange = (dobStr: string) => {
    setValue('dateOfBirth', dobStr);
    if (dobStr) {
      const dob = new Date(dobStr);
      const diff = Date.now() - dob.getTime();
      const calculatedAge = Math.max(0, Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000)));
      setValue('age', calculatedAge);
    }
  };

  const submitForm = async (values: PatientFormValues, allowDuplicate = false) => {
    try {
      const res = await api.post<{ patient: any }>('/patients', {
        ...values,
        allowDuplicate,
      });
      toast.success(`Registered ${res.patient.fullName} (${res.patient.patientCode}).`);
      setRegisteredPatient(res.patient);
      setDuplicates([]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.error(err.message);
        await checkDuplicates();
      } else {
        toast.error(err instanceof ApiError ? err.message : 'Failed to register patient.');
      }
    }
  };

  return (
    <Layout pageTitle="Register New Patient">
      <div className="max-w-4xl space-y-6">
        {registeredPatient ? (
          <div className="bg-white rounded-2xl border border-[#C5A45B] p-6 shadow-md space-y-4 print-container">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DEC9] pb-4">
              <div>
                <span className="text-xs font-bold uppercase text-[#80664A]">
                  Patient Registration Confirmation
                </span>
                <h2 className="font-display text-2xl font-bold text-[#164B36]">
                  {registeredPatient.fullName}
                </h2>
                <p className="text-sm font-bold text-[#245B43]">
                  Auto-generated Patient ID: {registeredPatient.patientCode}
                </p>
              </div>
              <div className="flex gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E5DEC9] text-xs font-semibold text-[#164B36]"
                >
                  <Printer className="w-4 h-4" />
                  Print Details
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      user?.role === 'ADMIN'
                        ? `/admin/appointments?patientId=${registeredPatient.id}`
                        : `/receptionist/book-appointment?patientId=${registeredPatient.id}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#164B36] text-white text-xs font-semibold"
                >
                  <CalendarPlus className="w-4 h-4 text-[#C5A45B]" />
                  Book Appointment
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRegisteredPatient(null);
                    reset({
                      gender: 'FEMALE',
                      registrationDate: new Date().toISOString().slice(0, 10),
                    });
                  }}
                  className="px-4 py-2 rounded-xl bg-[#F8F5EC] text-[#164B36] text-xs font-semibold"
                >
                  Register Another
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <p><span className="text-[#80664A]">Age / Gender:</span> {registeredPatient.age} yrs / {registeredPatient.gender}</p>
              <p><span className="text-[#80664A]">Phone:</span> {registeredPatient.phone}</p>
              <p><span className="text-[#80664A]">Email:</span> {registeredPatient.email || '—'}</p>
              <p><span className="text-[#80664A]">Blood Group:</span> {registeredPatient.bloodGroup || '—'}</p>
              <p><span className="text-[#80664A]">Emergency Contact:</span> {registeredPatient.emergencyContact}</p>
              <p><span className="text-[#80664A]">Registration Date:</span> {formatDate(registeredPatient.registrationDate)}</p>
              <p className="sm:col-span-2"><span className="text-[#80664A]">Address:</span> {registeredPatient.address}</p>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit((v) => submitForm(v, false))}
            className="bg-white rounded-2xl border border-[#E5DEC9] p-6 shadow-sm space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0ECE0] pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#164B36]">
                  Patient Registration Form
                </h2>
                <p className="text-xs text-[#80664A]">
                  Unique Patient ID (e.g., SPC-P-2026-XXXX) will be assigned automatically upon saving.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#F8F5EC] border border-[#E5DEC9] text-xs font-bold text-[#164B36]">
                Auto-ID Enabled
              </span>
            </div>

            {duplicates.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
                  <AlertTriangle className="w-4 h-4" />
                  Possible existing patient record(s) found with this phone number:
                </div>
                {duplicates.map((d) => (
                  <div key={d.id} className="text-xs text-amber-800 flex justify-between">
                    <span>
                      <strong>{d.patientCode}</strong> — {d.fullName} ({d.age} yrs, {d.gender})
                    </span>
                    <span>{d.phone}</span>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleSubmit((v) => submitForm(v, true))}
                  className="text-xs font-bold text-[#164B36] underline"
                >
                  Proceed anyway and create a distinct patient record
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  {...register('fullName')}
                  placeholder="Patient full legal name"
                  className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                />
                {errors.fullName && (
                  <p className="text-xs text-red-600 mt-1">{errors.fullName.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Registration Date
                </label>
                <input
                  type="date"
                  {...register('registrationDate')}
                  className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Date of Birth
                </label>
                <input
                  type="date"
                  onChange={(e) => handleDobChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Age (Years) *
                </label>
                <input
                  type="number"
                  {...register('age')}
                  className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                />
                {errors.age && <p className="text-xs text-red-600 mt-1">{errors.age.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Gender *
                </label>
                <select
                  {...register('gender')}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
                >
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Phone Number *
                </label>
                <input
                  type="text"
                  {...register('phone')}
                  onBlur={checkDuplicates}
                  placeholder="+91 98450 XXXXX"
                  className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                />
                {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Alternative Phone
                </label>
                <input
                  type="text"
                  {...register('altPhone')}
                  className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  {...register('email')}
                  className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                />
                {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Emergency Contact *
                </label>
                <input
                  type="text"
                  {...register('emergencyContact')}
                  placeholder="Name & phone number"
                  className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                />
                {errors.emergencyContact && (
                  <p className="text-xs text-red-600 mt-1">{errors.emergencyContact.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Blood Group (Optional)
                </label>
                <select
                  {...register('bloodGroup')}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
                >
                  <option value="">Unknown / Not specified</option>
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">
                  Address *
                </label>
                <textarea
                  rows={2}
                  {...register('address')}
                  placeholder="Residential address"
                  className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
                />
                {errors.address && (
                  <p className="text-xs text-red-600 mt-1">{errors.address.message}</p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-sm font-semibold"
              >
                <UserPlus className="w-4 h-4 text-[#C5A45B]" />
                {isSubmitting ? 'Registering...' : 'Save & Generate Patient ID'}
              </button>
            </div>
          </form>
        )}
      </div>
    </Layout>
  );
};
