import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { hasAccess } from './navigation';

// Wraps routes that need a logged-in user, optionally restricted by access level
export default function ProtectedRoute({ access = 'all' }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <p className="p-8 text-center text-gray-500">Chargement…</p>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!hasAccess(access, user)) {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}
