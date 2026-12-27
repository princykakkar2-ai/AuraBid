import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Container, Row, Col, Card, CardBody } from 'reactstrap';
import { UserContext } from '../contexts/UserContextProvider';

const HostDashboard = () => {
  const { authFetch, user } = useContext(UserContext);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRooms = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch('/api/users/me/rooms', { signal });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not load hosted rooms');
      setRooms(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      setError(err.message || 'Failed to load hosted rooms');
    } finally {
      if (!signal || !signal.aborted) setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    const controller = new AbortController();
    loadRooms(controller.signal);
    return () => controller.abort();
  }, [loadRooms]);

  return (
    <Container fluid="xl" className="my-4 px-3 px-md-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4 pb-3" style={{ borderBottom: '1px solid #243356' }}>
        <div>
          <span className="ipl-badge-role mb-1">Host Control Center</span>
          <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>
            {user?.fullName}&apos;s Hosted Rooms
          </h1>
          <p className="mb-0" style={{ color: '#A3B3CE', fontSize: '0.9rem' }}>
            Create, manage, launch, and close auction rooms you own.
          </p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Link to="/newauction" className="ipl-btn-gold text-decoration-none">+ Create Room</Link>
          <a
            href="http://localhost:9000/swagger-ui.html"
            target="_blank"
            rel="noreferrer"
            className="ipl-btn-ghost text-decoration-none"
          >
            API Docs ↗
          </a>
        </div>
      </div>

      {loading && (
        <div className="ipl-panel p-5 text-center" style={{ color: '#A3B3CE' }}>
          <div className="spinner-border text-warning mb-2" role="status" />
          <div>Loading your hosted rooms...</div>
        </div>
      )}

      {!loading && error && <div className="alert alert-danger">{error}</div>}

      {!loading && !error && rooms.length === 0 && (
        <div className="ipl-panel p-5 text-center">
          <h4 className="ipl-display fw-bold text-white mb-2">No Hosted Rooms Yet</h4>
          <p style={{ color: '#A3B3CE' }}>Create your first public or private auction room to start hosting.</p>
          <Link to="/newauction" className="ipl-btn-gold text-decoration-none d-inline-block mt-2">
            Create Your First Room
          </Link>
        </div>
      )}

      {!loading && !error && rooms.length > 0 && (
        <Row className="g-3">
          {rooms.map((room) => (
            <Col xl="4" md="6" key={room.id}>
              <Card className="ipl-player-card h-100">
                <CardBody className="p-4 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-2 gap-2">
                      <span className="ipl-display fw-bold" style={{ color: '#FFD700' }}>{room.roomCode}</span>
                      <div className="d-flex gap-1">
                        {room.isPrivate && <span className="ipl-badge-overseas" style={{ fontSize: '0.66rem' }}>PRIVATE</span>}
                        <span className="ipl-badge-role" style={{ fontSize: '0.66rem' }}>{room.status}</span>
                      </div>
                    </div>
                    <h4 className="ipl-display fw-bold text-white mb-1">{room.title}</h4>
                    <p className="small mb-3" style={{ color: '#94A3B8' }}>
                      Created {room.createdAt ? new Date(room.createdAt).toLocaleDateString() : '—'}
                    </p>
                    <div className="d-flex justify-content-between text-center py-2 px-1 rounded mb-3" style={{ background: 'rgba(6, 11, 26, 0.72)', border: '1px solid #243356' }}>
                      <div className="flex-fill">
                        <span className="ipl-stat-label" style={{ fontSize: '0.58rem' }}>PARTICIPANTS</span>
                        <span className="ipl-display fw-bold text-white">{room.participantCount}</span>
                      </div>
                      <div className="flex-fill" style={{ borderLeft: '1px solid #243356', borderRight: '1px solid #243356' }}>
                        <span className="ipl-stat-label" style={{ fontSize: '0.58rem' }}>ITEMS</span>
                        <span className="ipl-display fw-bold" style={{ color: '#38BDF8' }}>{room.totalItems}</span>
                      </div>
                      <div className="flex-fill">
                        <span className="ipl-stat-label" style={{ fontSize: '0.58rem' }}>SOLD</span>
                        <span className="ipl-display fw-bold" style={{ color: '#10B981' }}>{room.soldItems}</span>
                      </div>
                    </div>
                  </div>
                  <Link to={`/room/${encodeURIComponent(room.roomCode)}`} className="ipl-btn-gold text-decoration-none text-center">
                    Manage Room →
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

export default HostDashboard;
