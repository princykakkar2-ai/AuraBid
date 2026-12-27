import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../contexts/UserContextProvider';

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,72}$/;

const RegisterPage = () => {
  const { register } = useContext(UserContext);
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setFieldErrors({});

    const localErrors = {};
    if (fullName.trim().length < 2) {
      localErrors.fullName = 'Full name must be at least 2 characters';
    }
    if (!PASSWORD_REGEX.test(password)) {
      localErrors.password = 'Use 8+ chars with uppercase, lowercase, digit, and special character';
    }
    if (password !== confirmPassword) {
      localErrors.confirmPassword = 'Passwords do not match';
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      await register({ fullName, email, password, confirmPassword });
      navigate('/participant/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed');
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
            <span className="ipl-badge-role mb-2">New Account</span>
            <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>Register</h1>
            <p className="mt-1 mb-0" style={{ color: '#A3B3CE', fontSize: '0.88rem' }}>
              All new accounts start with the <strong>PARTICIPANT</strong> role. Roles are strictly
              managed server-side.
            </p>
            <hr className="ipl-divider my-4" />

            {errorMsg && (
              <div className="alert alert-danger py-2 px-3 small" role="alert">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="mb-3">
                <label className="ipl-label" htmlFor="reg-name">Full Name</label>
                <input
                  id="reg-name"
                  type="text"
                  className={`form-control ipl-input ${fieldErrors.fullName ? 'is-invalid' : ''}`}
                  placeholder="Aarav Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
                {fieldErrors.fullName && <div className="invalid-feedback">{fieldErrors.fullName}</div>}
              </div>

              <div className="mb-3">
                <label className="ipl-label" htmlFor="reg-email">Email Address</label>
                <input
                  id="reg-email"
                  type="email"
                  className={`form-control ipl-input ${fieldErrors.email ? 'is-invalid' : ''}`}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                {fieldErrors.email && <div className="invalid-feedback">{fieldErrors.email}</div>}
              </div>

              <div className="mb-3">
                <label className="ipl-label" htmlFor="reg-password">Password</label>
                <input
                  id="reg-password"
                  type="password"
                  className={`form-control ipl-input ${fieldErrors.password ? 'is-invalid' : ''}`}
                  placeholder="8+ chars, A-Z, a-z, 0-9, symbol"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                {fieldErrors.password && <div className="invalid-feedback">{fieldErrors.password}</div>}
              </div>

              <div className="mb-4">
                <label className="ipl-label" htmlFor="reg-confirm">Confirm Password</label>
                <input
                  id="reg-confirm"
                  type="password"
                  className={`form-control ipl-input ${fieldErrors.confirmPassword ? 'is-invalid' : ''}`}
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                {fieldErrors.confirmPassword && <div className="invalid-feedback">{fieldErrors.confirmPassword}</div>}
              </div>

              <button type="submit" className="ipl-btn-gold w-100" disabled={submitting}>
                {submitting ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>

            <p className="text-center mt-4 mb-0" style={{ color: '#A3B3CE', fontSize: '0.85rem' }}>
              Already have an account?{' '}
              <Link to="/login" style={{ color: '#FFD700', fontWeight: 600 }}>
                Sign in
              </Link>
            </p>
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default RegisterPage;
