import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Container, Row, Col, Card, CardBody } from 'reactstrap';
import { UserContext } from '../contexts/UserContextProvider';

const formatMoney = (value) =>
  (Number(value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ParticipantDashboard = () => {
  const { authFetch, user } = useContext(UserContext);
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMemberships = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch('/api/users/me/participations', { signal });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not load joined rooms');
      setMemberships(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      setError(err.message || 'Failed to load joined rooms');
    } finally {
      if (!signal || !signal.aborted) setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    const controller = new AbortController();
    loadMemberships(controller.signal);
    return () => controller.abort();
  }, [loadMemberships]);

  return (
    <Container fluid="xl" className="my-4 px-3 px-md-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4 pb-3" style={{ borderBottom: '1px solid #243356' }}>
        <div>
          <span className="ipl-badge-role mb-1">Bidder Dashboard</span>
          <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>
            {user?.fullName}&apos;s Joined Rooms
          </h1>
          <p className="mb-0" style={{ color: '#A3B3CE', fontSize: '0.9rem' }}>
            Track your remaining budget and jump back into live auction rooms.
          </p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Link to="/" className="ipl-btn-gold text-decoration-none">Explore Rooms</Link>
          <Link to="/demo/ipl" className="ipl-btn-ghost text-decoration-none">IPL Demo</Link>
        </div>
      </div>

      {loading && (
        <div className="ipl-panel p-5 text-center" style={{ color: '#A3B3CE' }}>
          <div className="spinner-border text-warning mb-2" role="status" />
          <div>Loading your participations...</div>
        </div>
      )}

      {!loading && error && <div className="alert alert-danger">{error}</div>}

      {!loading && !error && memberships.length === 0 && (
        <div className="ipl-panel p-5 text-center">
          <h4 className="ipl-display fw-bold text-white mb-2">You haven&apos;t joined any rooms yet</h4>
          <p style={{ color: '#A3B3CE' }}>Explore public rooms or enter an invitation code to join a private room.</p>
          <Link to="/" className="ipl-btn-gold text-decoration-none d-inline-block mt-2">
            Browse Auction Rooms
          </Link>
        </div>
      )}

      {!loading && !error && memberships.length > 0 && (
        <Row className="g-3">
          {memberships.map((m) => (
            <Col xl="4" md="6" key={m.participantId}>
              <Card className="ipl-player-card h-100">
                <CardBody className="p-4 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="ipl-display fw-bold" style={{ color: '#FFD700' }}>{m.roomCode}</span>
                      <span className="ipl-badge-role" style={{ fontSize: '0.66rem' }}>{m.roomStatus}</span>
                    </div>
                    <h4 className="ipl-display fw-bold text-white mb-1">{m.roomTitle}</h4>
                    <p className="small mb-3" style={{ color: '#A3B3CE' }}>
                      Registered as <strong className="text-white">{m.participantName}</strong>
                    </p>
                    <div className="p-3 rounded mb-3" style={{ background: 'rgba(6, 11, 26, 0.75)', border: '1px solid #243356' }}>
                      <span className="ipl-stat-label" style={{ fontSize: '0.62rem' }}>Remaining Budget</span>
                      <div className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.45rem', color: '#FFD700' }}>
                        {formatMoney(m.remainingBudget)}
                        <span className="small ms-2" style={{ color: '#6C7FA0', fontSize: '0.82rem' }}>
                          / {formatMoney(m.initialBudget)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Link to={`/room/${encodeURIComponent(m.roomCode)}`} className="ipl-btn-gold text-decoration-none text-center">
                    Enter Room →
                  </Link>
                </CardBody>
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </Container>
  );
};

export default ParticipantDashboard;
