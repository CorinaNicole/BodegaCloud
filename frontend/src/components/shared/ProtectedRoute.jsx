import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-violet-600 border-t-transparent" />
          <p className="text-xs text-text-secondary">Cargando sesión...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    // Si el usuario no tiene permiso para esta sección, redirige según su rol
    const fallbackPath = role === 'CAJERO' ? '/punto-de-venta' : '/resumen';
    return <Navigate to={fallbackPath} replace />;
  }

  return children;
}
