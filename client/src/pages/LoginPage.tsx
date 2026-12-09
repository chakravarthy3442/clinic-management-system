import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Leaf, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import { ClinicLogo } from '../components/ClinicLogo';
import { Modal } from '../components/ui/Modal';

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Please enter your username or email'),
  password: z.string().min(1, 'Please enter your password'),
  rememberMe: z.boolean().default(false),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { user, clinic, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSending, setForgotSending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '', rememberMe: false },
  });

  useEffect(() => {
    if (user) {
      if (user.role === 'ADMIN') navigate('/admin/dashboard', { replace: true });
      else if (user.role === 'RECEPTIONIST') navigate('/receptionist/dashboard', { replace: true });
      else if (user.role === 'DOCTOR') navigate('/doctor/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const redirectTo = await login(values.identifier, values.password, values.rememberMe);
      toast.success('Welcome back to Sree Priya Clinic.');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.';
      toast.error(msg);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    setForgotSending(true);
    try {
      const res = await api.post<{ message: string }>('/auth/forgot-password', {
        identifier: forgotEmail.trim(),
      });
      toast.info(res.message);
      setForgotOpen(false);
      setForgotEmail('');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to submit request.');
    } finally {
      setForgotSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F5EC] flex flex-col lg:flex-row">
      {/* Left Brand Showcase */}
      <div className="lg:w-1/2 bg-[#164B36] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-[#245B43]/50 blur-2xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-72 h-72 rounded-full bg-[#C5A45B]/15 blur-2xl pointer-events-none" />

        <div className="relative z-10">
          <ClinicLogo size={52} light subtitle={clinic?.tagline || 'Traditional Ayurveda, Holistic Healing.'} />
        </div>

        <div className="relative z-10 my-10 lg:my-0 space-y-6">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#245B43] border border-[#C5A45B]/40 text-xs font-semibold text-[#C5A45B]">
            <Sparkles className="w-3.5 h-3.5" />
            Unified Ayurvedic Healthcare Portal
          </span>
          <h2 className="font-display text-4xl sm:text-5xl font-bold leading-tight text-white">
            Holistic Healing,
            <br />
            <span className="text-[#C5A45B]">Seamlessly Coordinated.</span>
          </h2>
          <p className="text-white/80 text-sm sm:text-base max-w-md leading-relaxed">
            One integrated clinical system connecting front-desk care, Ayurvedic physicians,
            Panchakarma therapy schedules, pharmacy inventory, and billing in real time.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {[
              { title: 'Reception Desk', desc: 'Registration, queue & billing' },
              { title: 'Ayurveda Physicians', desc: 'Prakriti notes & prescriptions' },
              { title: 'Administration', desc: 'Staff, stock & analytics' },
            ].map((item) => (
              <div
                key={item.title}
                className="bg-[#245B43]/60 border border-white/10 rounded-xl p-3.5"
              >
                <div className="text-xs font-bold text-[#C5A45B]">{item.title}</div>
                <div className="text-xs text-white/75 mt-1">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-white/70">
          <ShieldCheck className="w-4 h-4 text-[#C5A45B]" />
          Role-verified access • Encrypted HTTP-only session protection
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-[#E5DEC9] p-8 sm:p-10">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#164B36]/10 text-[#164B36] mb-3">
              <Leaf className="w-6 h-6" />
            </div>
            <h1 className="font-display text-3xl font-bold text-[#164B36]">
              {clinic?.clinicName || 'SREE PRIYA CLINIC'}
            </h1>
            <p className="text-sm text-[#80664A] mt-1">
              Sign in with your clinic account. You will be redirected to your assigned workspace automatically.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#80664A] mb-1.5">
                Username or Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#80664A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoComplete="username"
                  placeholder="name@sreepriyaclinic.com"
                  {...register('identifier')}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#F8F5EC]/60 border border-[#E5DEC9] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#245B43]/30 focus:border-[#164B36]"
                />
              </div>
              {errors.identifier && (
                <p className="text-xs text-red-600 mt-1">{errors.identifier.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#80664A] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#80664A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  {...register('password')}
                  className="w-full pl-10 pr-11 py-2.5 bg-[#F8F5EC]/60 border border-[#E5DEC9] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#245B43]/30 focus:border-[#164B36]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#80664A] hover:text-[#164B36]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>
              )}
            </div>

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 cursor-pointer text-[#3C4A42]">
                <input
                  type="checkbox"
                  {...register('rememberMe')}
                  className="w-4 h-4 rounded border-[#A8B99B] text-[#164B36] focus:ring-[#164B36]"
                />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="font-semibold text-[#245B43] hover:text-[#164B36] hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-[#164B36] hover:bg-[#245B43] text-white font-semibold text-sm shadow-md hover:shadow-lg transition-all disabled:opacity-60"
            >
              {isSubmitting ? 'Signing in...' : 'Sign In to Clinic Portal'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#80664A]">
            {clinic?.address || '108 Dhanvantari Road, Indiranagar, Bengaluru'}
          </p>
        </div>
      </div>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Password Assistance"
        subtitle="Sree Priya Clinic Account Security"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleForgotSubmit} className="space-y-4">
          <p className="text-sm text-[#5B6B62]">
            Enter your registered email or username. An audit-logged reset request will be
            recorded for your Clinic Administrator.
          </p>
          <input
            type="text"
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            placeholder="Enter username or email"
            required
            className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm focus:outline-none focus:border-[#164B36]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={forgotSending}
              className="px-4 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold"
            >
              {forgotSending ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
