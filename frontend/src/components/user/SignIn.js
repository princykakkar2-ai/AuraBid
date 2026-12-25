import React, { useContext, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../../contexts/UserContextProvider';

const SignIn = () => {
  const { signIn } = useContext(UserContext);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  const signInUser = async (e) => {
    e.preventDefault();
    setMessage('');
    setSubmitting(true);
    try {
      await signIn(email, password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setMessage(err.message || 'Sign in failed. Check your credentials and backend connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container className="my-5 px-3">
      <Row className="justify-content-center">
        <Col lg="5" md="7" sm="10">
          <div className="ipl-stage-card p-4 p-md-5">
            <span className="ipl-badge-role mb-2">Aurabid Account</span>
            <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>Sign In</h1>
            <p className="mt-1 mb-0" style={{ color: '#A3B3CE', fontSize: '0.88rem' }}>
              Sign in to create auctions and place live bids persisted in PostgreSQL.
            </p>
            <hr className="ipl-divider my-4" />

            <form onSubmit={signInUser}>
              <div className="mb-3">
                <label className="ipl-label">Email</label>
                <input
                  type="email"
                  className="form-control ipl-input"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="mb-4">
                <label className="ipl-label">Password</label>
                <input
                  type="password"
                  className="form-control ipl-input"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="ipl-btn-gold w-100" disabled={submitting}>
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
              {message && <p className="ipl-alert-error mt-3 mb-0">{message}</p>}
            </form>

            <p className="text-center mt-4 mb-0" style={{ color: '#A3B3CE', fontSize: '0.85rem' }}>
              New to Aurabid?{' '}
              <Link to="/user-register" style={{ color: '#FFD700', textDecoration: 'none', fontWeight: 600 }}>
                Create account
              </Link>
              {' · '}
              <Link to="/demo/ipl" style={{ color: '#38BDF8', textDecoration: 'none', fontWeight: 600 }}>
                Try IPL Demo
              </Link>
            </p>
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default SignIn;
