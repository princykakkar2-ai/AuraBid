import React, { useState, useContext } from 'react';
import { Link } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../../contexts/UserContextProvider';
import { AuctionContext } from '../../contexts/AuctionContextProvider';

const SignUp = (props) => {
  const { demoSignUp } = useContext(UserContext);
  const { teams } = useContext(AuctionContext);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [teamId, setTeamId] = useState('MI');

  const signUpUser = (e) => {
    e.preventDefault();
    demoSignUp({ name, email, password, teamId });
    props.history.push('/user-login');
  };

  return (
    <Container className="my-5 px-3">
      <Row className="justify-content-center">
        <Col lg="5" md="7" sm="10">
          <div className="ipl-stage-card p-4 p-md-5">
            <span className="ipl-badge-role mb-2">Register Franchise</span>
            <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>Create Account</h1>
            <p className="mt-1 mb-0" style={{ color: '#A3B3CE', fontSize: '0.88rem' }}>
              Pick your franchise table and jump into the live bidding arena.
            </p>
            <hr className="ipl-divider my-4" />

            <form onSubmit={signUpUser}>
              <div className="mb-3">
                <label className="ipl-label">Owner Name</label>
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
                <label className="ipl-label">Home Franchise</label>
                <select
                  className="form-select ipl-input"
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id} style={{ background: '#0A1128' }}>
                      {t.fullName} ({t.shortName})
                    </option>
                  ))}
                </select>
              </div>
              <div className="mb-3">
                <label className="ipl-label">Email</label>
                <input
                  type="email"
                  className="form-control ipl-input"
                  placeholder="you@franchise.io"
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
              <button type="submit" className="ipl-btn-gold w-100">
                Sign Up
              </button>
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
