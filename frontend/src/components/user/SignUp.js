import React, { useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../../contexts/UserContextProvider';

const SignUp = () => {
  const { signUp } = useContext(UserContext);
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const signUpUser = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await signUp({ name, email, password });
      navigate('/user-login');
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container className="my-5 px-3">
      <Row className="justify-content-center">
        <Col lg="5" md="7" sm="10">
          <div className="ipl-stage-card p-4 p-md-5">
            <span className="ipl-badge-role mb-2">Register</span>
            <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>Create Account</h1>
            <p className="mt-1 mb-0" style={{ color: '#A3B3CE', fontSize: '0.88rem' }}>
              Register to list auctions and bid live on Aurabid.
            </p>
            <hr className="ipl-divider my-4" />

            <form onSubmit={signUpUser}>
              <div className="mb-3">
                <label className="ipl-label">Full Name</label>
                <input
                  type="text"
                  className="form-control ipl-input"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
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
                  placeholder="Create password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="ipl-btn-gold w-100" disabled={submitting}>
                {submitting ? 'Creating Account...' : 'Sign Up'}
              </button>
              {errorMsg && <p className="ipl-alert-error mt-3 mb-0">{errorMsg}</p>}
            </form>

            <p className="text-center mt-4 mb-0" style={{ color: '#A3B3CE', fontSize: '0.85rem' }}>
              Already registered?{' '}
              <Link to="/user-login" style={{ color: '#FFD700', textDecoration: 'none', fontWeight: 600 }}>
                Sign in
              </Link>
            </p>
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default SignUp;
