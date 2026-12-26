import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Container, Row, Col, Card, CardBody } from 'reactstrap';

const formatBudget = (value) => {
  const num = Number(value) || 0;
  return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const Home = ({ searchQuery = '' }) => {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [joinCode, setJoinCode] = useState('');

  const loadRooms = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/auctions', { signal });
      if (!response.ok) {
        throw new Error(`Backend responded with HTTP ${response.status}`);
      }
      const data = await response.json();
      setRooms(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      setRooms([]);
      setError('Unable to reach the Aurabid backend API (http://localhost:9000). Start Spring Boot or try the local IPL Demo.');
    } finally {
      if (!signal || !signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadRooms(controller.signal);
    return () => controller.abort();
  }, [loadRooms]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (r) =>
        (r.title || '').toLowerCase().includes(q) ||
        (r.roomCode || '').toLowerCase().includes(q)
    );
  }, [rooms, searchQuery]);

  const handleQuickJoin = (e) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned) {
      navigate(`/room/${encodeURIComponent(cleaned)}`);
    }
  };

  return (
    <Container fluid="xl" className="px-3 px-md-4 my-4">
      <div className="ipl-stage-card p-4 p-md-5 mb-4">
        <Row className="g-4 align-items-center">
          <Col lg="7">
            <span className="ipl-badge-role mb-2">Real-Time Multi-Room Platform</span>
            <h1 className="ipl-player-name" style={{ fontSize: '2.6rem' }}>
              Active Auction Rooms
            </h1>
            <p className="mt-2 mb-4" style={{ color: '#A3B3CE', fontSize: '0.96rem', maxWidth: '580px' }}>
              Host your own live auction room or join an existing room by code. Powered by Spring Boot,
              H2 in-memory storage, JPA optimistic locking, and STOMP WebSockets.
            </p>
            <div className="d-flex flex-wrap gap-2">
              <Link to="/newauction" className="ipl-btn-gold text-decoration-none">
                + Create Auction Room
              </Link>
              <Link to="/demo/ipl" className="ipl-btn-ghost text-decoration-none">
                IPL Demo →
              </Link>
            </div>
          </Col>

          <Col lg="5">
            <form
              onSubmit={handleQuickJoin}
              className="p-3 p-md-4 rounded-3"
              style={{ background: 'rgba(6, 11, 26, 0.78)', border: '1px solid #243356' }}
            >
              <label className="ipl-label">Join by Room Code</label>
              <div className="d-flex gap-2 mt-1">
                <input
                  type="text"
                  className="form-control ipl-input text-uppercase"
                  placeholder="e.g. IPL-2026"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  required
                />
                <button type="submit" className="ipl-btn-gold px-4">
                  Enter
                </button>
              </div>
              <p className="mb-0 mt-2" style={{ color: '#6C7FA0', fontSize: '0.78rem' }}>
                Try the seeded sample room: <strong style={{ color: '#FFD700' }}>IPL-2026</strong>
              </p>
            </form>
          </Col>
        </Row>
      </div>

      {loading && (
        <div className="ipl-panel p-5 text-center" style={{ color: '#A3B3CE' }}>
          Loading auction rooms...
        </div>
      )}

      {!loading && error && (
        <div className="ipl-panel p-4 p-md-5 text-center">
          <h4 className="ipl-display fw-bold mb-2" style={{ color: '#FFD700', fontSize: '1.5rem' }}>
            Backend API Offline
          </h4>
          <p className="mx-auto mb-4" style={{ color: '#A3B3CE', maxWidth: '580px', fontSize: '0.92rem' }}>
            {error}
          </p>
          <div className="d-flex justify-content-center flex-wrap gap-2">
            <button type="button" className="ipl-btn-ghost" onClick={() => loadRooms()}>
              Retry Connection
            </button>
            <Link to="/demo/ipl" className="ipl-btn-gold text-decoration-none">
              Open IPL Demo
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && filteredRooms.length === 0 && (
        <div className="ipl-panel p-5 text-center">
          <h4 className="ipl-display fw-bold mb-2" style={{ color: '#F8FAFC', fontSize: '1.5rem' }}>
            {searchQuery.trim() ? 'No rooms match your search' : 'No auction rooms yet'}
          </h4>
          <p className="mb-4" style={{ color: '#A3B3CE', fontSize: '0.92rem' }}>
            Create your first multi-room auction or jump into the local IPL simulator.
          </p>
          <div className="d-flex justify-content-center flex-wrap gap-2">
            <Link to="/newauction" className="ipl-btn-gold text-decoration-none">
              Create Room
            </Link>
            <Link to="/demo/ipl" className="ipl-btn-ghost text-decoration-none">
              IPL Demo
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && filteredRooms.length > 0 && (
        <Row className="g-3">
          {filteredRooms.map((room) => (
            <Col xl="4" md="6" sm="12" key={room.id}>
              <Card className="ipl-player-card h-100">
                <CardBody className="p-4 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-2 gap-2">
                      <span
                        className="ipl-display px-2 py-1 rounded fw-bold"
                        style={{
                          fontSize: '0.82rem',
                          letterSpacing: '0.08em',
                          background: 'rgba(255, 215, 0, 0.14)',
                          border: '1px solid rgba(255, 215, 0, 0.45)',
                          color: '#FFD700'
                        }}
                      >
                        {room.roomCode}
                      </span>
                      <span
                        className="ipl-display px-2 py-0 rounded fw-bold"
                        style={{
                          fontSize: '0.72rem',
                          background: room.liveItems > 0 ? '#10B981' : '#334155',
                          color: room.liveItems > 0 ? '#0A1128' : '#E2E8F0'
                        }}
                      >
                        {room.liveItems > 0 ? 'LIVE NOW' : 'READY'}
                      </span>
                    </div>

                    <h4 className="ipl-display fw-bold mb-2" style={{ color: '#F8FAFC', fontSize: '1.5rem' }}>
                      {room.title}
                    </h4>

                    <div
                      className="d-flex justify-content-between text-center py-2 px-1 rounded mb-3"
                      style={{ background: 'rgba(6, 11, 26, 0.72)', border: '1px solid #243356' }}
                    >
                      <div className="flex-fill">
                        <span className="ipl-stat-label" style={{ fontSize: '0.58rem' }}>TEAMS</span>
                        <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.15rem', color: '#F8FAFC' }}>
                          {room.participantCount}
                        </span>
                      </div>
                      <div className="flex-fill" style={{ borderLeft: '1px solid #243356', borderRight: '1px solid #243356' }}>
                        <span className="ipl-stat-label" style={{ fontSize: '0.58rem' }}>ITEMS</span>
                        <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.15rem', color: '#38BDF8' }}>
                          {room.totalItems}
                        </span>
                      </div>
                      <div className="flex-fill">
                        <span className="ipl-stat-label" style={{ fontSize: '0.58rem' }}>SOLD</span>
                        <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.15rem', color: '#10B981' }}>
                          {room.soldItems}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="d-flex justify-content-between align-items-end gap-2">
                    <div>
                      <span className="ipl-stat-label" style={{ fontSize: '0.6rem' }}>Default Budget</span>
                      <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.25rem', color: '#FFD700', lineHeight: 1 }}>
                        {formatBudget(room.defaultBudgetPerParticipant)}
                      </span>
                    </div>
                    <Link
                      to={`/room/${encodeURIComponent(room.roomCode)}`}
                      className="ipl-btn-gold text-decoration-none"
                    >
                      Enter Room →
                    </Link>
                  </div>
                </CardBody>
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </Container>
  );
};

export default Home;
