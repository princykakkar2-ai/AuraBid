import React, { useState, useEffect, useCallback, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Container, Row, Col, Card, CardBody } from 'reactstrap';
import { UserContext } from '../contexts/UserContextProvider';

const STATUS_FILTERS = ['ALL', 'UPCOMING', 'LIVE', 'COMPLETED'];

const formatBudget = (value) =>
  (Number(value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const Home = ({ searchQuery = '' }) => {
  const { isAuthenticated, hasRole, token } = useContext(UserContext);
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [categories, setCategories] = useState([]);
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [joinCode, setJoinCode] = useState('');

  useEffect(() => {
    fetch('/api/auctions/categories')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setCategories(Array.isArray(data) ? data.filter((c) => typeof c === 'string') : []))
      .catch(() => {});
  }, []);

  const loadRooms = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (categoryFilter) params.set('category', categoryFilter);
      params.set('sort', sortBy);
      params.set('page', String(page));
      params.set('size', '9');
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const response = await fetch(`/api/auctions/discover?${params.toString()}`, { headers, signal });
      if (!response.ok) {
        throw new Error(`Backend responded with HTTP ${response.status}`);
      }
      const data = await response.json();
      if (Array.isArray(data)) {
        setRooms(data);
        setTotalPages(1);
      } else {
        setRooms(Array.isArray(data.content) ? data.content : []);
        setTotalPages(Number(data.totalPages) || 0);
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      setRooms([]);
      setError('Unable to reach the Aurabid backend API (http://localhost:9000). Start Spring Boot or try the local IPL Demo.');
    } finally {
      if (!signal || !signal.aborted) {
        setLoading(false);
      }
    }
  }, [searchQuery, statusFilter, categoryFilter, sortBy, page, token]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => loadRooms(controller.signal), searchQuery.trim() ? 200 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadRooms, searchQuery]);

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
            <h1 className="ipl-player-name" style={{ fontSize: '2.55rem' }}>
              Explore Auction Rooms
            </h1>
            <p className="mt-2 mb-4" style={{ color: '#A3B3CE', fontSize: '0.96rem', maxWidth: '580px' }}>
              Secured with JWT authentication, BCrypt password hashing, role-based host authorization,
              private invitation rooms, optimistic locking, and live STOMP WebSockets.
            </p>
            <div className="d-flex flex-wrap gap-2">
              {isAuthenticated && hasRole('HOST', 'ADMIN') ? (
                <Link to="/newauction" className="ipl-btn-gold text-decoration-none">
                  + Create Auction Room
                </Link>
              ) : !isAuthenticated ? (
                <Link to="/register" className="ipl-btn-gold text-decoration-none">
                  Get Started Free
                </Link>
              ) : (
                <Link to="/participant/dashboard" className="ipl-btn-gold text-decoration-none">
                  My Joined Rooms
                </Link>
              )}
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
              <label className="ipl-label">Enter Room by Code</label>
              <div className="d-flex gap-2 mt-1">
                <input
                  type="text"
                  className="form-control ipl-input text-uppercase"
                  placeholder="e.g. IPL-2026"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  required
                />
                <button type="submit" className="ipl-btn-gold px-4">Enter</button>
              </div>
              <p className="mb-0 mt-2" style={{ color: '#6C7FA0', fontSize: '0.78rem' }}>
                Public sample room: <strong style={{ color: '#FFD700' }}>IPL-2026</strong> · Private rooms prompt for invitation code.
              </p>
            </form>
          </Col>
        </Row>
      </div>

      {/* Status, Category & Sort Bar */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div className="d-flex flex-wrap gap-2">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              className={`ipl-filter-chip ${statusFilter === st ? 'is-active' : ''}`}
              onClick={() => { setStatusFilter(st); setPage(0); }}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="d-flex flex-wrap gap-2 align-items-center">
          <select
            className="form-select form-select-sm ipl-input"
            style={{ width: '150px' }}
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }}
          >
            <option value="" style={{ background: '#0A1128' }}>All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c} style={{ background: '#0A1128' }}>{c}</option>
            ))}
          </select>
          <select
            className="form-select form-select-sm ipl-input"
            style={{ width: '140px' }}
            value={sortBy}
            onChange={(e) => { setSortBy(e.target.value); setPage(0); }}
          >
            <option value="newest" style={{ background: '#0A1128' }}>Newest</option>
            <option value="oldest" style={{ background: '#0A1128' }}>Oldest</option>
            <option value="active" style={{ background: '#0A1128' }}>Most Active</option>
          </select>
        </div>
      </div>

      {loading && (
        <div className="ipl-panel p-5 text-center" style={{ color: '#A3B3CE' }}>
          <div className="spinner-border text-warning mb-2" role="status" />
          <div>Loading auction rooms...</div>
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
            <Link to="/demo/ipl" className="ipl-btn-gold text-decoration-none">Open IPL Demo</Link>
          </div>
        </div>
      )}

      {!loading && !error && rooms.length === 0 && (
        <div className="ipl-panel p-5 text-center">
          <h4 className="ipl-display fw-bold mb-2 text-white">No auction rooms found</h4>
          <p className="mb-3" style={{ color: '#A3B3CE', fontSize: '0.92rem' }}>
            Try adjusting your search or status filter, or explore the local IPL simulator.
          </p>
          <Link to="/demo/ipl" className="ipl-btn-gold text-decoration-none">Open IPL Demo</Link>
        </div>
      )}

      {!loading && !error && rooms.length > 0 && (
        <Row className="g-3">
          {rooms.map((room) => (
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
                      <div className="d-flex gap-1">
                        {room.isPrivate && (
                          <span className="ipl-badge-overseas" style={{ fontSize: '0.68rem' }}>PRIVATE</span>
                        )}
                        <span
                          className="ipl-display px-2 py-0 rounded fw-bold"
                          style={{
                            fontSize: '0.72rem',
                            background:
                              room.status === 'LIVE'
                                ? '#10B981'
                                : room.status === 'COMPLETED'
                                  ? '#475569'
                                  : '#334155',
                            color: room.status === 'LIVE' ? '#0A1128' : '#E2E8F0'
                          }}
                        >
                          {room.status}
                        </span>
                      </div>
                    </div>

                    <h4 className="ipl-display fw-bold mb-1 text-white" style={{ fontSize: '1.45rem' }}>
                      {room.title}
                    </h4>
                    <p className="small mb-2" style={{ color: '#94A3B8' }}>
                      Host: <strong className="text-white">{room.hostName}</strong> ·{' '}
                      {room.createdAt ? new Date(room.createdAt).toLocaleDateString() : '—'}
                    </p>

                    <div
                      className="d-flex justify-content-between text-center py-2 px-1 rounded mb-3"
                      style={{ background: 'rgba(6, 11, 26, 0.72)', border: '1px solid #243356' }}
                    >
                      <div className="flex-fill">
                        <span className="ipl-stat-label" style={{ fontSize: '0.58rem' }}>PARTICIPANTS</span>
                        <span className="ipl-display fw-bold ipl-tabular text-white" style={{ fontSize: '1.15rem' }}>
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
                      <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.2rem', color: '#FFD700', lineHeight: 1 }}>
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

      {!loading && !error && totalPages > 1 && (
        <div className="d-flex justify-content-center align-items-center gap-2 mt-4">
          <button type="button" className="ipl-btn-ghost" disabled={page <= 0} onClick={() => setPage((p) => p - 1)}>
            ← Prev
          </button>
          <span className="small" style={{ color: '#A3B3CE' }}>
            Page {page + 1} of {totalPages}
          </span>
          <button type="button" className="ipl-btn-ghost" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next →
          </button>
        </div>
      )}
    </Container>
  );
};

export default Home;
