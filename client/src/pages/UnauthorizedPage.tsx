import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ClinicLogo } from '../components/ClinicLogo';

export const UnauthorizedPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const homePath =
    user?.role === 'ADMIN'
      ? '/admin/dashboard'
      : user?.role === 'RECEPTIONIST'
        ? '/receptionist/dashboard'
        : user?.role === 'DOCTOR'
          ? '/doctor/dashboard'
          : '/login';

  return (
    <div className="min-h-screen bg-[#F8F5EC] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-3xl border border-[#E5DEC9] shadow-xl p-8 text-center">
        <div className="flex justify-center mb-5">
          <ClinicLogo size={44} showText={false} />
        </div>
        <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="font-display text-3xl font-bold text-[#164B36]">Access Restricted</h1>
        <p className="text-sm text-[#5B6B62] mt-2">
          Your signed-in role (<span className="font-bold text-[#164B36]">{user?.role || 'Guest'}</span>) is not authorized to open this portal section.
        </p>
        <button
          type="button"
          onClick={() => navigate(homePath, { replace: true })}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white text-sm font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to My Dashboard
        </button>
      </div>
    </div>
  );
};
