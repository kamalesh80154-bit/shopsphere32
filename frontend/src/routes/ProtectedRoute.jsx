import { Navigate, useLocation } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import useAuth from '../hooks/useAuth';

function ProtectedRoute({ children }) {
  const location = useLocation();
  const { loading, isAuthenticated, sessionError } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <LoaderCircle size={40} className="animate-spin text-blue-600" />
      </div>
    );
  }

  if (sessionError) {
    return (
      <div className="py-24 text-center">
        <p>{sessionError}</p>

        <button
          onClick={() => window.location.reload()}
          className="mt-4 rounded-xl bg-blue-600 px-6 py-3 text-white"
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return children;
}

export default ProtectedRoute;
