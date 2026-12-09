import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { StaffManagementPage } from './pages/admin/StaffManagementPage';
import { DoctorsManagementPage } from './pages/admin/DoctorsManagementPage';
import { AdminClinicalOversightPage } from './pages/admin/AdminClinicalOversightPage';
import { ClinicSettingsPage } from './pages/admin/ClinicSettingsPage';
import { AuditLogsPage } from './pages/admin/AuditLogsPage';
import { ReceptionistDashboardPage } from './pages/receptionist/ReceptionistDashboardPage';
import { RegisterPatientPage } from './pages/receptionist/RegisterPatientPage';
import { DoctorDashboardPage } from './pages/doctor/DoctorDashboardPage';
import { DoctorConsultationsPage } from './pages/doctor/DoctorConsultationsPage';
import { DoctorPrescriptionsPage } from './pages/doctor/DoctorPrescriptionsPage';
import { DoctorFollowUpsPage } from './pages/doctor/DoctorFollowUpsPage';
import { DoctorSchedulePage } from './pages/doctor/DoctorSchedulePage';
import { PatientsPage } from './pages/shared/PatientsPage';
import { AppointmentsPage } from './pages/shared/AppointmentsPage';
import { QueuePage } from './pages/shared/QueuePage';
import { BillingPage } from './pages/shared/BillingPage';
import { TreatmentsPage } from './pages/shared/TreatmentsPage';
import { InventoryPage } from './pages/shared/InventoryPage';
import { ReportsPage } from './pages/shared/ReportsPage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import { ProfilePage } from './pages/shared/ProfilePage';

const HomeRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'ADMIN') return <Navigate to="/admin/dashboard" replace />;
  if (user.role === 'RECEPTIONIST') return <Navigate to="/receptionist/dashboard" replace />;
  if (user.role === 'DOCTOR') return <Navigate to="/doctor/dashboard" replace />;
  return <Navigate to="/login" replace />;
};

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />

            {/* ADMIN ROUTES */}
            <Route
              path="/admin/dashboard"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminDashboardPage /></ProtectedRoute>}
            />
            <Route
              path="/admin/receptionists"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><StaffManagementPage roleFilter="RECEPTIONIST" /></ProtectedRoute>}
            />
            <Route
              path="/admin/doctors"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><DoctorsManagementPage /></ProtectedRoute>}
            />
            <Route
              path="/admin/staff"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><StaffManagementPage roleFilter="ALL" /></ProtectedRoute>}
            />
            <Route
              path="/admin/patients"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><PatientsPage /></ProtectedRoute>}
            />
            <Route
              path="/admin/register-patient"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><RegisterPatientPage /></ProtectedRoute>}
            />
            <Route
              path="/admin/appointments"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><AppointmentsPage /></ProtectedRoute>}
            />
            <Route
              path="/admin/consultations"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminClinicalOversightPage mode="consultations" /></ProtectedRoute>}
            />
            <Route
              path="/admin/prescriptions"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminClinicalOversightPage mode="prescriptions" /></ProtectedRoute>}
            />
            <Route
              path="/admin/treatments"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><TreatmentsPage /></ProtectedRoute>}
            />
            <Route
              path="/admin/billing"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><BillingPage /></ProtectedRoute>}
            />
            <Route
              path="/admin/inventory"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><InventoryPage defaultTab="medicines" /></ProtectedRoute>}
            />
            <Route
              path="/admin/suppliers"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><InventoryPage defaultTab="suppliers" /></ProtectedRoute>}
            />
            <Route
              path="/admin/reports"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><ReportsPage /></ProtectedRoute>}
            />
            <Route
              path="/admin/settings"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><ClinicSettingsPage /></ProtectedRoute>}
            />
            <Route
              path="/admin/audit-logs"
              element={<ProtectedRoute allowedRoles={['ADMIN']}><AuditLogsPage /></ProtectedRoute>}
            />

            {/* RECEPTIONIST ROUTES */}
            <Route
              path="/receptionist/dashboard"
              element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}><ReceptionistDashboardPage /></ProtectedRoute>}
            />
            <Route
              path="/receptionist/register-patient"
              element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}><RegisterPatientPage /></ProtectedRoute>}
            />
            <Route
              path="/receptionist/patients"
              element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}><PatientsPage /></ProtectedRoute>}
            />
            <Route
              path="/receptionist/book-appointment"
              element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}><AppointmentsPage defaultOpenBooking /></ProtectedRoute>}
            />
            <Route
              path="/receptionist/schedule"
              element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}><AppointmentsPage /></ProtectedRoute>}
            />
            <Route
              path="/receptionist/queue"
              element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}><QueuePage /></ProtectedRoute>}
            />
            <Route
              path="/receptionist/billing"
              element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}><BillingPage defaultTab="invoices" /></ProtectedRoute>}
            />
            <Route
              path="/receptionist/treatments"
              element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}><TreatmentsPage /></ProtectedRoute>}
            />
            <Route
              path="/receptionist/medicine-sales"
              element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}><BillingPage defaultTab="medicine-sales" /></ProtectedRoute>}
            />
            <Route
              path="/receptionist/payments"
              element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}><BillingPage defaultTab="payments" /></ProtectedRoute>}
            />
            <Route
              path="/receptionist/notifications"
              element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}><NotificationsPage /></ProtectedRoute>}
            />
            <Route
              path="/receptionist/profile"
              element={<ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}><ProfilePage /></ProtectedRoute>}
            />

            {/* DOCTOR ROUTES */}
            <Route
              path="/doctor/dashboard"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorDashboardPage /></ProtectedRoute>}
            />
            <Route
              path="/doctor/appointments"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><AppointmentsPage /></ProtectedRoute>}
            />
            <Route
              path="/doctor/queue"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><QueuePage /></ProtectedRoute>}
            />
            <Route
              path="/doctor/patients"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><PatientsPage /></ProtectedRoute>}
            />
            <Route
              path="/doctor/medical-history"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorConsultationsPage mode="medical-history" /></ProtectedRoute>}
            />
            <Route
              path="/doctor/consultations"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorConsultationsPage mode="consultations" /></ProtectedRoute>}
            />
            <Route
              path="/doctor/prescriptions"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorPrescriptionsPage /></ProtectedRoute>}
            />
            <Route
              path="/doctor/treatment-plans"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><TreatmentsPage /></ProtectedRoute>}
            />
            <Route
              path="/doctor/follow-ups"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorFollowUpsPage /></ProtectedRoute>}
            />
            <Route
              path="/doctor/history"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorConsultationsPage mode="history" /></ProtectedRoute>}
            />
            <Route
              path="/doctor/schedule"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorSchedulePage /></ProtectedRoute>}
            />
            <Route
              path="/doctor/notifications"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><NotificationsPage /></ProtectedRoute>}
            />
            <Route
              path="/doctor/profile"
              element={<ProtectedRoute allowedRoles={['DOCTOR']}><ProfilePage /></ProtectedRoute>}
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
