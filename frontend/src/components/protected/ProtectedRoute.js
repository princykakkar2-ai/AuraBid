import React, { useContext } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { UserContext } from '../../contexts/UserContextProvider';

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useContext(UserContext);
  const location = useLocation();

  if (loading) {
    return (
      <div className="container py-5 text-center" style={{ color: '#A3B3CE' }}>
        Checking session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/user-login" state={{ from: location }} replace />;
  }

  return children;
};

export default ProtectedRoute;
