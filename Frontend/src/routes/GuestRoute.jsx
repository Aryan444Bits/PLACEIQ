import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function GuestRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#FAF6F0] dark:bg-[#09090B]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#C2410C] border-t-transparent" />
      </div>
    );
  }

  if (user) {
    const target =
      user.role === 'recruiter'
        ? '/recruiter/dashboard'
        : user.role === 'coordinator'
          ? '/coordinator/dashboard'
          : user.role === 'admin'
            ? '/admin/dashboard'
            : '/dashboard';
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
