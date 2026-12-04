import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { BootLoader } from '@/components/shared/BusyIndicator';
import { UserRole } from '@/types';

interface ProtectedRouteProps {
  allowedRole: UserRole;
  children: React.ReactNode;
}

export default function ProtectedRoute({ allowedRole, children }: ProtectedRouteProps) {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return <BootLoader label="Opening your portal…" />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== allowedRole) {
    return <Navigate to={`/${user.role}`} replace />;
  }

  return <>{children}</>;
}
