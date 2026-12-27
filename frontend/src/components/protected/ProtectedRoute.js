import React, { useContext } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Container } from 'reactstrap';
import { UserContext } from '../../contexts/UserContextProvider';

const ProtectedRoute = ({ allowedRoles, children }) => {
  const { isAuthenticated, user, loading } = useContext(UserContext);
  const location = useLocation();

  if (loading) {
    return (
      <Container className="py-5 text-center" style={{ color: '#A3B3CE' }}>
        <div className="spinner-border text-warning mb-2" role="status" />
        <div>Verifying session...</div>
      </Container>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return (
      <Container className="py-5 text-center">
        <div className="ipl-panel p-5 mx-auto" style={{ maxWidth: '560px' }}>
          <span className="ipl-badge-overseas mb-2 d-inline-block">Access Denied (403)</span>
          <h2 className="ipl-display fw-bold text-white mb-2">Insufficient Permissions</h2>
          <p style={{ color: '#A3B3CE', fontSize: '0.92rem' }}>
            Your current role (<strong>{user.role}</strong>) does not have access to this page.
            Required role: <strong>{allowedRoles.join(' or ')}</strong>.
          </p>
          <div className="d-flex justify-content-center gap-2 mt-3 flex-wrap">
            <Link to="/" className="ipl-btn-gold text-decoration-none">Explore Rooms</Link>
            <Link to="/profile" className="ipl-btn-ghost text-decoration-none">My Profile</Link>
          </div>
        </div>
      </Container>
    );
  }

  return children;
};

export default ProtectedRoute;
