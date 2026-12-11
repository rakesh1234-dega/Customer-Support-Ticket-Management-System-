import { Route, Routes } from 'react-router-dom';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminProfilePage } from '../pages/admin/AdminProfilePage';
import { AdminSettingsPage } from '../pages/admin/AdminSettingsPage';
import { AdminTicketDetailsPage } from '../pages/admin/AdminTicketDetailsPage';
import { AllTicketsPage } from '../pages/admin/AllTicketsPage';
import { AssignTicketPage } from '../pages/admin/AssignTicketPage';
import { CustomerManagementPage } from '../pages/admin/CustomerManagementPage';
import { EmployeeManagementPage } from '../pages/admin/EmployeeManagementPage';
import { ReportsAnalyticsPage } from '../pages/admin/ReportsAnalyticsPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { HomePage } from '../pages/auth/HomePage';
import { LoginPage } from '../pages/auth/LoginPage';
import { NotFoundPage } from '../pages/auth/NotFoundPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { UnauthorizedPage } from '../pages/auth/UnauthorizedPage';
import { CreateTicketPage } from '../pages/customer/CreateTicketPage';
import { CustomerDashboardPage } from '../pages/customer/CustomerDashboardPage';
import { CustomerProfilePage } from '../pages/customer/CustomerProfilePage';
import { CustomerTicketDetailsPage } from '../pages/customer/CustomerTicketDetailsPage';
import { MyTicketsPage } from '../pages/customer/MyTicketsPage';
import { AssignedTicketsPage } from '../pages/employee/AssignedTicketsPage';
import { EmployeeDashboardPage } from '../pages/employee/EmployeeDashboardPage';
import { EmployeeProfilePage } from '../pages/employee/EmployeeProfilePage';
import { EmployeeTicketDetailsPage } from '../pages/employee/EmployeeTicketDetailsPage';
import { ResolutionFormPage } from '../pages/employee/ResolutionFormPage';
import { TicketCommentsPage } from '../pages/employee/TicketCommentsPage';
import { ROLES } from '../utils/constants';
import { ProtectedRoute } from './ProtectedRoute';
import { PublicOnlyRoute } from './PublicOnlyRoute';
import { RoleRoute } from './RoleRoute';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />

      {/* Public Auth Routes */}
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      {/* Protected Portal Routes */}
      <Route element={<ProtectedRoute />}>
        {/* Customer Portal */}
        <Route element={<RoleRoute allowedRoles={[ROLES.CUSTOMER]} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/customer/dashboard" element={<CustomerDashboardPage />} />
            <Route path="/customer/tickets/new" element={<CreateTicketPage />} />
            <Route path="/customer/tickets" element={<MyTicketsPage />} />
            <Route path="/customer/tickets/:id" element={<CustomerTicketDetailsPage />} />
            <Route path="/customer/profile" element={<CustomerProfilePage />} />
          </Route>
        </Route>

        {/* Admin Portal */}
        <Route element={<RoleRoute allowedRoles={[ROLES.ADMIN]} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/tickets" element={<AllTicketsPage />} />
            <Route path="/admin/tickets/:id" element={<AdminTicketDetailsPage />} />
            <Route path="/admin/employees" element={<EmployeeManagementPage />} />
            <Route path="/admin/customers" element={<CustomerManagementPage />} />
            <Route path="/admin/assign" element={<AssignTicketPage />} />
            <Route path="/admin/reports" element={<ReportsAnalyticsPage />} />
            <Route path="/admin/settings" element={<AdminSettingsPage />} />
            <Route path="/admin/profile" element={<AdminProfilePage />} />
          </Route>
        </Route>

        {/* Employee Workspace */}
        <Route element={<RoleRoute allowedRoles={[ROLES.EMPLOYEE]} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/employee/dashboard" element={<EmployeeDashboardPage />} />
            <Route path="/employee/tickets" element={<AssignedTicketsPage />} />
            <Route path="/employee/tickets/:id" element={<EmployeeTicketDetailsPage />} />
            <Route path="/employee/comments" element={<TicketCommentsPage />} />
            <Route path="/employee/tickets/:id/comments" element={<TicketCommentsPage />} />
            <Route path="/employee/resolutions" element={<ResolutionFormPage />} />
            <Route path="/employee/tickets/:id/resolve" element={<ResolutionFormPage />} />
            <Route path="/employee/profile" element={<EmployeeProfilePage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
