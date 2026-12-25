import React, { useContext, useState } from 'react';
import { useHistory, Link } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../../contexts/UserContextProvider';
import { AuctionContext } from '../../contexts/AuctionContextProvider';
import { DEMO_CREDENTIALS } from '../../data/iplData';

const SignIn = () => {
  const { demoSignIn } = useContext(UserContext);
  const { setActiveTeamId } = useContext(AuctionContext);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const history = useHistory();

  const fillDemo = () => {
    setEmail(DEMO_CREDENTIALS.email);
    setPassword(DEMO_CREDENTIALS.password);
    setMessage('');
  };

  const signInUser = (e) => {
    e.preventDefault();
    const loggedIn = demoSignIn(email, password);
    if (loggedIn) {
      if (loggedIn.teamId) {
        setActiveTeamId(loggedIn.teamId);
      }
      history.push('/');
    } else {
      setMessage(`Invalid credentials. Demo login: ${DEMO_CREDENTIALS.email} / ${DEMO_CREDENTIALS.password}`);
    }
  };

  return (
    <Container className="my-5 px-3">
      <Row className="justify-content-center">
        <Col lg="5" md="7" sm="10">
          <div className="ipl-stage-card p-4 p-md-5">
            <span className="ipl-badge-role mb-2">Franchise Owner Access</span>
            <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>Sign In</h1>
            <p className="mt-1 mb-0" style={{ color: '#A3B3CE', fontSize: '0.88rem' }}>
              Enter your franchise credentials to manage bids inside Code Aura IPL Mega Auction.
            </p>
            <hr className="ipl-divider my-4" />

            <form onSubmit={signInUser}>
              <div className="mb-3">
                <label className="ipl-label">Email</label>
                <input
                  type="email"
                  className="form-control ipl-input"
                  placeholder="demo@codeaura.io"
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
              <button type="submit" className="ipl-btn-gold w-100">
                Enter War Room
              </button>
              {message && <p className="ipl-alert-error mt-3 mb-0">{message}</p>}
            </form>

            <div
              className="mt-4 p-3 rounded"
              style={{ background: '#060B1A', border: '1px solid rgba(255, 215, 0, 0.35)' }}
            >
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="ipl-display fw-bold" style={{ color: '#FFD700', fontSize: '0.85rem', letterSpacing: '0.08em' }}>
                  Demo Sign-In ID
                </span>
                <button type="button" onClick={fillDemo} className="ipl-btn-ghost" style={{ padding: '0.2rem 0.65rem', fontSize: '0.75rem' }}>
                  Auto-fill
                </button>
              </div>
              <div style={{ color: '#A3B3CE', fontSize: '0.82rem', lineHeight: 1.6 }}>
                <div>Email: <code style={{ color: '#F8FAFC' }}>{DEMO_CREDENTIALS.email}</code></div>
                <div>Password: <code style={{ color: '#F8FAFC' }}>{DEMO_CREDENTIALS.password}</code></div>
              </div>
            </div>

            <p className="text-center mt-4 mb-0" style={{ color: '#A3B3CE', fontSize: '0.85rem' }}>
              New franchise owner?{' '}
              <Link to="/user-register" style={{ color: '#FFD700', textDecoration: 'none', fontWeight: 600 }}>
                Create account
              </Link>
            </p>
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default SignIn;
