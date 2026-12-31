import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Container } from 'reactstrap';
import { UserContext } from '../contexts/UserContextProvider';

const NotificationsPage = () => {
  const { authFetch } = useContext(UserContext);
  const [data, setData] = useState({ content: [], page: 0, totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async (page = 0) => {
    setLoading(true);
    setErr('');
    try {
      const res = await authFetch(`/api/notifications?page=${page}&size=20`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Could not load notifications');
      }
      setData(await res.json());
    } catch (e) {
      setErr(e.message || 'Could not load notifications');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    load(0);
  }, [load]);

  const markRead = async (id) => {
    setErr('');
    try {
      const res = await authFetch(`/api/notifications/${id}/read`, { method: 'PUT' });
      if (!res.ok) throw new Error('Could not mark notification as read');
      setData((prev) => ({
        ...prev,
        content: prev.content.map((n) => (n.id === id ? { ...n, read: true } : n))
      }));
    } catch (e) {
      setErr(e.message || 'Could not mark notification as read');
    }
  };

  const markAllRead = async () => {
    setErr('');
    try {
      const res = await authFetch('/api/notifications/read-all', { method: 'PUT' });
      if (!res.ok) throw new Error('Could not mark notifications as read');
      setData((prev) => ({
        ...prev,
        content: prev.content.map((n) => ({ ...n, read: true }))
      }));
    } catch (e) {
      setErr(e.message || 'Could not mark notifications as read');
    }
  };

  return (
    <Container fluid="xl" className="my-4 px-3 px-md-4">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4 pb-2" style={{ borderBottom: '1px solid #243356' }}>
        <div>
          <span className="ipl-badge-role mb-1">Inbox</span>
          <h1 className="ipl-player-name" style={{ fontSize: '2.1rem' }}>Notifications</h1>
        </div>
        <button type="button" className="ipl-btn-gold" onClick={markAllRead}>Mark All Read</button>
      </div>

      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      {loading ? (
        <div className="ipl-panel p-5 text-center"><div className="spinner-border text-warning" /></div>
      ) : data.content.length === 0 ? (
        <div className="ipl-panel p-5 text-center small" style={{ color: '#94A3B8' }}>
          You have no notifications yet.
        </div>
      ) : (
        <div className="d-flex flex-column gap-2">
          {data.content.map((n) => (
            <div
              key={n.id}
              className="ipl-panel p-3 d-flex justify-content-between align-items-center flex-wrap gap-2"
              style={{ borderLeft: n.read ? undefined : '4px solid #FFD700' }}
            >
              <div>
                <div className="d-flex align-items-center gap-2 mb-1">
                  <span className="badge bg-secondary" style={{ fontSize: '0.68rem' }}>{n.type}</span>
                  <strong className="text-white">{n.title}</strong>
                </div>
                <div className="small" style={{ color: '#A3B3CE' }}>{n.message}</div>
                <div style={{ color: '#6C7FA0', fontSize: '0.72rem' }}>
                  {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                </div>
              </div>
              <div className="d-flex gap-2 align-items-center">
                {n.roomCode && (
                  <Link to={`/room/${encodeURIComponent(n.roomCode)}`} className="ipl-btn-ghost text-decoration-none">
                    Open Room
                  </Link>
                )}
                {!n.read && (
                  <button type="button" className="ipl-btn-gold" onClick={() => markRead(n.id)}>
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Container>
  );
};

export default NotificationsPage;
