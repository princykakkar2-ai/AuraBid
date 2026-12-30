import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Container, Row, Col, Card, CardBody } from 'reactstrap';
import { UserContext } from '../contexts/UserContextProvider';

const formatMoney = (value) =>
  (Number(value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ParticipantDashboard = () => {
  const { authFetch, user } = useContext(UserContext);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch('/api/dashboard', { signal });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not load dashboard');
      setDashboard(data);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      setError(err.message);
    } finally {
      if (!signal || !signal.aborted) setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  const removeWatch = async (roomCode) => {
    const res = await authFetch(`/api/watchlist/${encodeURIComponent(roomCode)}`, { method: 'DELETE' });
    if (res.ok) loadDashboard();
  };

  if (loading) return <Container className="my-5 text-center"><div className="spinner-border text-warning" /></Container>;
  if (error) return <Container className="my-4"><div className="alert alert-danger">{error}</div></Container>;

  return (
    <Container fluid="xl" className="my-4 px-3 px-md-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4 pb-2" style={{ borderBottom: '1px solid #243356' }}>
        <div>
          <span className="ipl-badge-role mb-1">{dashboard.role} DASHBOARD</span>
          <h1 className="ipl-player-name" style={{ fontSize: '2.1rem' }}>Welcome, {user?.fullName}</h1>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Link to="/" className="ipl-btn-gold text-decoration-none">Explore Rooms</Link>
          <Link to="/notifications" className="ipl-btn-ghost text-decoration-none">
            Notifications ({dashboard.unreadNotifications || 0})
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <Row className="g-3 mb-4">
        {[
          { label: 'Joined', value: dashboard.totalAuctionsJoined, color: '#F8FAFC' },
          { label: 'Hosted', value: dashboard.totalAuctionsHosted, color: '#38BDF8' },
          { label: 'Items Won', value: dashboard.itemsWon, color: '#10B981' },
          { label: 'Total Spent', value: formatMoney(dashboard.totalSpent), color: '#F97316' },
          { label: 'Remaining Budget', value: formatMoney(dashboard.remainingBudget), color: '#FFD700' },
          { label: 'Unread Alerts', value: dashboard.unreadNotifications, color: '#A78BFA' }
        ].map((k) => (
          <Col lg="2" md="4" xs="6" key={k.label}>
            <div className="ipl-panel p-3 text-center h-100">
              <span className="ipl-stat-label">{k.label}</span>
              <div className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.5rem', color: k.color }}>{k.value}</div>
            </div>
          </Col>
        ))}
      </Row>

      <Row className="g-3">
        <Col lg="7">
          <div className="ipl-panel p-3 mb-3">
            <h5 className="ipl-display fw-bold mb-3" style={{ color: '#FFD700' }}>Joined Auction Rooms</h5>
            {(dashboard.participations || []).length === 0 ? (
              <p className="small text-secondary mb-0">No rooms joined yet.</p>
            ) : (
              <Row className="g-2">
                {dashboard.participations.map((m) => (
                  <Col md="6" key={m.participantId}>
                    <Card className="ipl-player-card h-100">
                      <CardBody className="p-3">
                        <div className="d-flex justify-content-between mb-1">
                          <span className="fw-bold text-warning">{m.roomCode}</span>
                          <span className="badge bg-secondary">{m.roomStatus}</span>
                        </div>
                        <div className="text-white fw-semibold mb-1">{m.roomTitle}</div>
                        <div className="small text-secondary mb-2">As {m.participantName} · Budget: {formatMoney(m.remainingBudget)}</div>
                        <Link to={`/room/${encodeURIComponent(m.roomCode)}`} className="ipl-btn-gold text-decoration-none d-inline-block">Enter →</Link>
                      </CardBody>
                    </Card>
                  </Col>
                ))}
              </Row>
            )}
          </div>

          <div className="ipl-panel p-3">
            <h5 className="ipl-display fw-bold mb-3" style={{ color: '#FFD700' }}>Saved Watchlist ({(dashboard.watchlist || []).length})</h5>
            {(dashboard.watchlist || []).length === 0 ? (
              <p className="small text-secondary mb-0">Save auctions from the Explore page to track them here.</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {dashboard.watchlist.map((w) => (
                  <div key={w.id} className="p-2 px-3 rounded d-flex justify-content-between align-items-center" style={{ background: 'rgba(6,11,26,0.6)', border: '1px solid #243356' }}>
                    <div>
                      <div className="text-white fw-semibold">{w.title} <span className="small text-warning">({w.roomCode})</span></div>
                      <div className="small text-secondary">{w.category} · {w.status}</div>
                    </div>
                    <div className="d-flex gap-2">
                      <Link to={`/room/${encodeURIComponent(w.roomCode)}`} className="ipl-btn-ghost text-decoration-none">Open</Link>
                      <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => removeWatch(w.roomCode)}>Remove</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Col>

        <Col lg="5">
          <div className="ipl-panel p-3">
            <h5 className="ipl-display fw-bold mb-3" style={{ color: '#FFD700' }}>Recent Bid Activity</h5>
            {(dashboard.recentActivity || []).length === 0 ? (
              <p className="small text-secondary mb-0">No recent bid activity.</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {dashboard.recentActivity.map((b) => (
                  <div key={b.id} className="p-2 px-3 rounded d-flex justify-content-between align-items-center" style={{ background: 'rgba(6,11,26,0.6)', border: '1px solid #243356' }}>
                    <div>
                      <div className="text-white small fw-semibold">{b.itemName}</div>
                      <div style={{ color: '#6C7FA0', fontSize: '0.7rem' }}>{new Date(b.placedAt).toLocaleString()}</div>
                    </div>
                    <strong className="text-warning">{formatMoney(b.bidAmount)}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default ParticipantDashboard;
