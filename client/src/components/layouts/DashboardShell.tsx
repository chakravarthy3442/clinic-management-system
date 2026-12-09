import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  LogOut,
  Menu,
  Search,
  X,
  LayoutDashboard,
  Users,
  Stethoscope,
  UserCog,
  CalendarDays,
  FileText,
  Pill,
  Sparkles,
  Receipt,
  Package,
  Truck,
  BarChart3,
  Settings,
  ShieldCheck,
  UserPlus,
  Clock,
  CreditCard,
  Bell,
  UserCheck,
  ClipboardList,
  CalendarClock,
  History,
  CalendarRange,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ClinicLogo } from '../ClinicLogo';
import { NotificationDropdown } from '../NotificationDropdown';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

interface DashboardShellProps {
  portalTitle: string;
  pageTitle: string;
  navItems: NavItem[];
  showGlobalSearch?: boolean;
  onGlobalSearch?: (q: string) => void;
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  portalTitle,
  pageTitle,
  navItems,
  showGlobalSearch = true,
  onGlobalSearch,
  children,
}) => {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Signed out safely.');
      navigate('/login');
    } catch {
      toast.error('Could not complete logout.');
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onGlobalSearch) {
      onGlobalSearch(searchInput);
    } else if (searchInput.trim()) {
      const base =
        user?.role === 'ADMIN'
          ? '/admin/patients'
          : user?.role === 'DOCTOR'
            ? '/doctor/patients'
            : '/receptionist/patients';
      navigate(`${base}?search=${encodeURIComponent(searchInput.trim())}`);
    }
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#164B36] text-white">
      <div className="px-5 py-5 border-b border-white/10">
        <ClinicLogo size={38} light subtitle={portalTitle} />
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#245B43] text-white shadow-sm border-l-4 border-[#C5A45B]'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0 text-[#C5A45B]" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-200 hover:bg-red-900/40 hover:text-white transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F5EC]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-72 h-full shadow-2xl relative z-10">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg bg-white/10 text-white"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
            {SidebarContent}
          </div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E5DEC9] px-4 sm:px-6 py-3 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-[#F8F5EC] text-[#164B36]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="lg:hidden">
              <ClinicLogo size={32} showText={false} />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#164B36] truncate">
                {pageTitle}
              </h1>
              <p className="text-[11px] text-[#80664A] hidden sm:block">
                Sree Priya Clinic • Traditional Ayurveda, Holistic Healing
              </p>
            </div>
          </div>

          {showGlobalSearch && (
            <form onSubmit={handleSearchSubmit} className="hidden lg:block flex-1 max-w-md">
              <div className="relative">
                <Search className="w-4 h-4 text-[#80664A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search patient ID, name, or phone..."
                  className="w-full pl-9 pr-4 py-2 bg-[#F8F5EC] border border-[#E5DEC9] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#245B43]/30"
                />
              </div>
            </form>
          )}

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <NotificationDropdown />

            <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-[#E5DEC9]">
              <div className="w-9 h-9 rounded-xl bg-[#164B36] text-[#C5A45B] flex items-center justify-center font-bold text-sm">
                {user?.fullName?.charAt(0) || 'U'}
              </div>
              <div className="leading-tight">
                <div className="text-xs font-bold text-[#164B36]">{user?.fullName}</div>
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#A8B99B]/30 text-[#164B36]">
                  {user?.role}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-xl bg-[#F8F5EC] hover:bg-red-50 text-[#80664A] hover:text-red-700 transition-colors"
              title="Logout"
              aria-label="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Receptionists', to: '/admin/receptionists', icon: UserCheck },
  { label: 'Doctors', to: '/admin/doctors', icon: Stethoscope },
  { label: 'Staff Management', to: '/admin/staff', icon: UserCog },
  { label: 'Patients', to: '/admin/patients', icon: Users },
  { label: 'Appointments', to: '/admin/appointments', icon: CalendarDays },
  { label: 'Consultations', to: '/admin/consultations', icon: FileText },
  { label: 'Prescriptions', to: '/admin/prescriptions', icon: Pill },
  { label: 'Treatments', to: '/admin/treatments', icon: Sparkles },
  { label: 'Billing & Payments', to: '/admin/billing', icon: Receipt },
  { label: 'Medicines & Inventory', to: '/admin/inventory', icon: Package },
  { label: 'Suppliers', to: '/admin/suppliers', icon: Truck },
  { label: 'Reports & Analytics', to: '/admin/reports', icon: BarChart3 },
  { label: 'Clinic Settings', to: '/admin/settings', icon: Settings },
  { label: 'Audit Logs', to: '/admin/audit-logs', icon: ShieldCheck },
];

export const RECEPTIONIST_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/receptionist/dashboard', icon: LayoutDashboard },
  { label: 'Register New Patient', to: '/receptionist/register-patient', icon: UserPlus },
  { label: 'Patient List', to: '/receptionist/patients', icon: Users },
  { label: 'Book Appointment', to: '/receptionist/book-appointment', icon: CalendarDays },
  { label: 'Appointment Schedule', to: '/receptionist/schedule', icon: CalendarRange },
  { label: "Today's Patient Queue", to: '/receptionist/queue', icon: Clock },
  { label: 'Billing & Payments', to: '/receptionist/billing', icon: Receipt },
  { label: 'Treatment Booking', to: '/receptionist/treatments', icon: Sparkles },
  { label: 'Medicine Sales', to: '/receptionist/medicine-sales', icon: Pill },
  { label: 'Payment History', to: '/receptionist/payments', icon: CreditCard },
  { label: 'Notifications', to: '/receptionist/notifications', icon: Bell },
  { label: 'My Profile', to: '/receptionist/profile', icon: UserCheck },
];

export const DOCTOR_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/doctor/dashboard', icon: LayoutDashboard },
  { label: "Today's Appointments", to: '/doctor/appointments', icon: CalendarDays },
  { label: 'Patient Queue', to: '/doctor/queue', icon: Clock },
  { label: 'All My Patients', to: '/doctor/patients', icon: Users },
  { label: 'Patient Medical History', to: '/doctor/medical-history', icon: ClipboardList },
  { label: 'Consultations', to: '/doctor/consultations', icon: Stethoscope },
  { label: 'Ayurvedic Prescriptions', to: '/doctor/prescriptions', icon: Pill },
  { label: 'Treatment Plans', to: '/doctor/treatment-plans', icon: Sparkles },
  { label: 'Follow-up Management', to: '/doctor/follow-ups', icon: CalendarClock },
  { label: 'Consultation History', to: '/doctor/history', icon: History },
  { label: 'My Schedule', to: '/doctor/schedule', icon: CalendarRange },
  { label: 'Notifications', to: '/doctor/notifications', icon: Bell },
  { label: 'My Profile', to: '/doctor/profile', icon: UserCheck },
];

export const AdminLayout: React.FC<{ pageTitle: string; children: React.ReactNode }> = ({
  pageTitle,
  children,
}) => (
  <DashboardShell portalTitle="ADMIN PORTAL" pageTitle={pageTitle} navItems={ADMIN_NAV_ITEMS}>
    {children}
  </DashboardShell>
);

export const ReceptionistLayout: React.FC<{ pageTitle: string; children: React.ReactNode }> = ({
  pageTitle,
  children,
}) => (
  <DashboardShell
    portalTitle="RECEPTIONIST DASHBOARD"
    pageTitle={pageTitle}
    navItems={RECEPTIONIST_NAV_ITEMS}
  >
    {children}
  </DashboardShell>
);

export const DoctorLayout: React.FC<{ pageTitle: string; children: React.ReactNode }> = ({
  pageTitle,
  children,
}) => (
  <DashboardShell portalTitle="DOCTOR DASHBOARD" pageTitle={pageTitle} navItems={DOCTOR_NAV_ITEMS}>
    {children}
  </DashboardShell>
);
