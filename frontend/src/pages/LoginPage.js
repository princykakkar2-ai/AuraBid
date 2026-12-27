import React, { useContext, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../contexts/UserContextProvider';

const LoginPage = () => {
  const { login, authNotice, setAuthNotice } = useContext(UserContext);
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setFieldErrors({});
    setAuthNotice('');
    setSubmitting(true);
    try {
      const user = await login({ email, password });
      if (from === '/') {
        if (user.role === 'HOST' || user.role === 'ADMIN') {
          navigate('/host/dashboard', { replace: true });
        } else {
          navigate('/participant/dashboard', { replace: true });
        }
      } else {
        navigate(from, { replace: true });
      }
    } catch (err) {
      setErrorMsg(err.message || 'Sign in failed');
      setFieldErrors(err.fieldErrors || {});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container className="my-5 px-3">
      <Row className="justify-content-center">
        <Col lg="5" md="7" sm="10">
          <div className="ipl-stage-card p-4 p-md-5">
            <span className="ipl-badge-role mb-2">Secure JWT Access</span>
            <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>Sign In</h1>
            <p className="mt-1 mb-0" style={{ color: '#A3B3CE', fontSize: '0.88rem' }}>
              Sign in with your Aurabid account to join auction rooms, bid live, or manage hosted rooms.
            </p>
            <hr className="ipl-divider my-4" />

            {authNotice && (
              <div className="alert alert-warning py-2 px-3 small" role="status">
                {authNotice}
              </div>
            )}
            {errorMsg && (
              <div className="alert alert-danger py-2 px-3 small" role="alert">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="mb-3">
                <label className="ipl-label" htmlFor="login-email">Email Address</label>
                <input
                  id="login-email"
                  type="email"
                  className={`form-control ipl-input ${fieldErrors.email ? 'is-invalid' : ''}`}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                {fieldErrors.email && <div className="invalid-feedback">{fieldErrors.email}</div>}
              </div>

              <div className="mb-4">
                <label className="ipl-label" htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  type="password"
                  className={`form-control ipl-input ${fieldErrors.password ? 'is-invalid' : ''}`}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                {fieldErrors.password && <div className="invalid-feedback">{fieldErrors.password}</div>}
              </div>

              <button type="submit" className="ipl-btn-gold w-100" disabled={submitting}>
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>

            <p className="text-center mt-4 mb-0" style={{ color: '#A3B3CE', fontSize: '0.85rem' }}>
              Need an account?{' '}
              <Link to="/register" style={{ color: '#FFD700', fontWeight: 600 }}>
                Create one
              </Link>
              {' · '}
              <Link to="/demo/ipl" style={{ color: '#38BDF8', fontWeight: 600 }}>
                Try IPL Demo
              </Link>
            </p>
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default LoginPage;
