import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './routes/ProtectedRoute';
import GuestRoute from './routes/GuestRoute';
import AppLayout from './components/layout/AppLayout';

// Auth & Fallback
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import NotFoundPage from './pages/NotFoundPage';

// Student Pages
import DashboardPage from './pages/DashboardPage';
import ProfilePage from './pages/ProfilePage';
import MockInterviewPage from './pages/MockInterviewPage';
import CodingChallengesPage from './pages/CodingChallengesPage';
import RoadmapPage from './pages/RoadmapPage';
import GitHubReviewPage from './pages/GitHubReviewPage';
import JobsPage from './pages/JobsPage';

// Recruiter Pages
import RecruiterDashboard from './pages/recruiter/RecruiterDashboard';
import JobPostingsPage from './pages/recruiter/JobPostingsPage';
import ApplicantPipelinePage from './pages/recruiter/ApplicantPipelinePage';
import InterviewsPage from './pages/recruiter/InterviewsPage';
import HiresPage from './pages/recruiter/HiresPage';
import RecruiterSettingsPage from './pages/recruiter/RecruiterSettingsPage';

// Coordinator Pages
import CoordinatorDashboard from './pages/coordinator/CoordinatorDashboard';
import PlacementDrivesPage from './pages/coordinator/PlacementDrivesPage';
import CompaniesPage from './pages/coordinator/CompaniesPage';
import CohortAnalyticsPage from './pages/coordinator/CohortAnalyticsPage';
import StudentAccessPage from './pages/coordinator/StudentAccessPage';
import CoordinatorChallengesPage from './pages/coordinator/CoordinatorChallengesPage';
import AlertsPage from './pages/coordinator/AlertsPage';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import UserManagementPage from './pages/admin/UserManagementPage';
import RoleApprovalsPage from './pages/admin/RoleApprovalsPage';
import ProblemBankPage from './pages/admin/ProblemBankPage';
import SystemHealthPage from './pages/admin/SystemHealthPage';
import AuditLogsPage from './pages/admin/AuditLogsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Guest Routes */}
              <Route element={<GuestRoute />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
              </Route>

              {/* Student Routes */}
              <Route element={<ProtectedRoute allowedRoles={['student']} />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/mock-interview" element={<MockInterviewPage />} />
                  <Route path="/interviews" element={<MockInterviewPage />} />
                  <Route path="/coding-challenges" element={<CodingChallengesPage />} />
                  <Route path="/challenges" element={<CodingChallengesPage />} />
                  <Route path="/roadmap" element={<RoadmapPage />} />
                  <Route path="/github-review" element={<GitHubReviewPage />} />
                  <Route path="/github" element={<GitHubReviewPage />} />
                  <Route path="/jobs" element={<JobsPage />} />
                </Route>
              </Route>

              {/* Recruiter Routes */}
              <Route element={<ProtectedRoute allowedRoles={['recruiter']} />}>
                <Route element={<AppLayout />}>
                  <Route path="/recruiter/dashboard" element={<RecruiterDashboard />} />
                  <Route path="/recruiter/jobs" element={<JobPostingsPage />} />
                  <Route path="/recruiter/applicants" element={<ApplicantPipelinePage />} />
                  <Route path="/recruiter/interviews" element={<InterviewsPage />} />
                  <Route path="/recruiter/hires" element={<HiresPage />} />
                  <Route path="/recruiter/settings" element={<RecruiterSettingsPage />} />
                </Route>
              </Route>

              {/* Coordinator Routes */}
              <Route element={<ProtectedRoute allowedRoles={['coordinator']} />}>
                <Route element={<AppLayout />}>
                  <Route path="/coordinator/dashboard" element={<CoordinatorDashboard />} />
                  <Route path="/coordinator/drives" element={<PlacementDrivesPage />} />
                  <Route path="/coordinator/companies" element={<CompaniesPage />} />
                  <Route path="/coordinator/analytics" element={<CohortAnalyticsPage />} />
                  <Route path="/coordinator/students" element={<StudentAccessPage />} />
                  <Route path="/coordinator/challenges" element={<CoordinatorChallengesPage />} />
                  <Route path="/coordinator/alerts" element={<AlertsPage />} />
                </Route>
              </Route>

              {/* Admin Routes */}
              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route element={<AppLayout />}>
                  <Route path="/admin/dashboard" element={<AdminDashboard />} />
                  <Route path="/admin/users" element={<UserManagementPage />} />
                  <Route path="/admin/approvals" element={<RoleApprovalsPage />} />
                  <Route path="/admin/problems" element={<ProblemBankPage />} />
                  <Route path="/admin/health" element={<SystemHealthPage />} />
                  <Route path="/admin/logs" element={<AuditLogsPage />} />
                  <Route path="/admin/settings" element={<AdminSettingsPage />} />
                </Route>
              </Route>

              {/* 404 */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
