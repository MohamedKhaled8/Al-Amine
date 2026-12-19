import { useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { clearLiveData, startLiveSync } from '@infrastructure/data/liveStore';
import { useAuthStore } from '@application/state/useAuthStore';
import { MobileNav, Sidebar } from '@presentation/components/Nav';
import Dashboard from '@presentation/pages/Dashboard';
import Students from '@presentation/pages/Students';
import Teachers from '@presentation/pages/Teachers';
import Attendance from '@presentation/pages/Attendance';
import AttendanceReports from '@presentation/pages/AttendanceReports';
import TeacherAttendance from '@presentation/pages/TeacherAttendance';
import Finance from '@presentation/pages/Finance';
import FinanceReports from '@presentation/pages/FinanceReports';
import Library from '@presentation/pages/Library';
import Portal from '@presentation/pages/Portal';
import LoginPage from '@presentation/pages/LoginPage';
import RegisterPage from '@presentation/pages/RegisterPage';
import ForgotPasswordPage from '@presentation/pages/ForgotPasswordPage';
import ResetPasswordPage from '@presentation/pages/ResetPasswordPage';
import VerifyEmailPage from '@presentation/pages/VerifyEmailPage';
import AuthCallbackPage from '@presentation/pages/AuthCallbackPage';
import UnauthorizedPage from '@presentation/pages/UnauthorizedPage';
import ProfilePage from '@presentation/pages/ProfilePage';
import AdminUsersPage from '@presentation/pages/AdminUsersPage';
import SiteContentPage from '@presentation/pages/SiteContentPage';
import StudentHome from '@presentation/pages/StudentHome';
import FacultyPage from '@presentation/pages/FacultyPage';
import TeacherProfilePage from '@presentation/pages/TeacherProfilePage';
import FaqAdminPage from '@presentation/pages/FaqAdminPage';
import FacultyAdminPage from '@presentation/pages/FacultyAdminPage';
import FacultyLibraryAdminPage from '@presentation/pages/FacultyLibraryAdminPage';
import { SplashScreen } from '@presentation/components/SplashScreen';
import { GuestOnly, RequireAuth, RequireRole } from '@presentation/guards/RoleGuard';
import { StudentSiteHeader } from '@presentation/components/StudentSiteHeader';
import '@presentation/styles/zad-home.css';
import '@presentation/styles/home-redesign.css';

/** Students get the student site's look (top bar, no admin sidebar); staff get the dashboard. */
function RoleShell() {
  const role = useAuthStore((s) => s.profile?.role);
  return role === 'student' ? <StudentShell /> : <PortalShell />;
}

/** Open every screen at the top (the public home page keeps its own scroll). */
function useScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
}

function useShellEffects() {
  const userId = useAuthStore((s) => s.userId);
  useScrollTop();

  // Load the live database for the signed-in account and keep it in sync.
  useEffect(() => {
    const stop = startLiveSync();
    return () => {
      stop();
      clearLiveData();
    };
  }, [userId]);
}

function StudentShell() {
  useShellEffects();
  return <StudentFrame />;
}

/** Public student pages (faculty): same frame, no sign-in and no dashboard sync. */
function PublicStudentShell() {
  useScrollTop();
  return <StudentFrame />;
}

function StudentFrame() {
  return (
    <div dir="rtl" className="surface-ivory flex min-h-dvh w-full max-w-full flex-col overflow-x-clip text-[#332D24]">
      <div className="zad-page">
        <StudentSiteHeader base="/student-home" />
      </div>
      <main className="min-w-0 w-full flex-1 px-4 py-6 md:px-8 md:py-8">
        <div className="mx-auto w-full min-w-0 max-w-[1200px]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function PortalShell() {
  useShellEffects();
  return (
    <div id="app-shell" dir="rtl" className="surface-ivory flex min-h-dvh w-full max-w-full overflow-x-clip text-[#332D24]">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
      <MobileNav />
      <main className="min-w-0 w-full flex-1 px-4 py-5 md:px-8 md:py-7">
        <div className="mx-auto w-full min-w-0 max-w-[1440px]">
          <Outlet />
        </div>
      </main>
      </div>
    </div>
  );
}

/** students have no admin dashboard: their home is the student page */
function StaffDashboard() {
  const role = useAuthStore((s) => s.profile?.role);
  if (role === 'student') return <Navigate to="/student-home" replace />;
  return <Dashboard />;
}

export function App() {
  return (
    <>
      <SplashScreen />
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
        <Route path="/student-home" element={<StudentHome />} />
        <Route element={<PublicStudentShell />}>
          <Route path="/faculty" element={<FacultyPage />} />
          <Route path="/faculty/:teacherId" element={<TeacherProfilePage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<RoleShell />}>
            <Route path="/" element={<StaffDashboard />} />
            <Route path="/library" element={<Library />} />
            <Route path="/portal" element={<Portal />} />
            <Route path="/profile" element={<ProfilePage />} />

            <Route element={<RequireRole permission="students" />}>
              <Route path="/students" element={<Students />} />
            </Route>
            <Route element={<RequireRole permission="teachers" />}>
              <Route path="/teachers" element={<Teachers />} />
            </Route>
            <Route element={<RequireRole permission="attendance" />}>
              <Route path="/attendance" element={<Attendance />} />
              <Route path="/teacher-attendance" element={<TeacherAttendance />} />
            </Route>
            <Route element={<RequireRole permission="reports" />}>
              <Route path="/attendance-reports" element={<AttendanceReports />} />
            </Route>
            <Route element={<RequireRole permission="finance" />}>
              <Route path="/finance" element={<Finance />} />
              <Route path="/finance-reports" element={<FinanceReports />} />
            </Route>
            <Route element={<RequireRole permission="users" />}>
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/site-content" element={<SiteContentPage />} />
              <Route path="/admin/faq" element={<FaqAdminPage />} />
              <Route path="/admin/faculty" element={<FacultyAdminPage />} />
              <Route path="/admin/faculty/:teacherId" element={<FacultyLibraryAdminPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<UnauthorizedPage />} />
      </Routes>
    </>
  );
}
