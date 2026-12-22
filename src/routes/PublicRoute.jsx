import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { ROUTES } from '../constants';
import LoadingSpinner from '../components/ui/LoadingSpinner';

function PublicRoute() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  const authOnly = [ROUTES.LOGIN, ROUTES.FORGOT_PASSWORD].includes(location.pathname);
  if (loading && authOnly) {
    return (
      <div className="h-screen w-full flex justify-center items-center bg-swoosh-black text-swoosh-gold">
        <LoadingSpinner message="Checking session..." />
      </div>
    );
  }

  if (isAuthenticated && authOnly) {
    return <Navigate to={ROUTES.ADMIN} replace />;
  }
  return <Outlet />;
}

export default PublicRoute;

