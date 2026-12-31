import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../contexts/UserContextProvider';

const AdminDashboardPage = () => {
  const { authFetch } = useContext(UserContext);
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [rooms, setRooms] = useState([]);
  const [reported, setReported] = useState([]);
  const [logs, setLogs] = useState([]);
  const [notice, setNotice] = useState('');
  const [err, setErr] = useState('');

  const loadAll = useCallback(async (signal) => {
    setErr('');
    try {
      const opts = signal ? { signal } : undefined;
      const [uRes, rRes, cRes, lRes] = await Promise.all([
        authFetch(`/api/admin/users/paged?search=${encodeURIComponent(userSearch)}&size=25`, opts),
        authFetch('/api/admin/rooms?size=25', opts),
        authFetch('/api/admin/chat/reported', opts),
        authFetch('/api/admin/audit-logs?size=20', opts)
      ]);
      if (uRes.ok) setUsers((await uRes.json()).content || []);
      if (rRes.ok) setRooms((await rRes.json()).content || []);
      if (cRes.ok) setReported(await cRes.json());
      if (lRes.ok) setLogs((await lRes.json()).content || []);
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      setErr(e.message || 'Failed to load admin data');
    }
  }, [authFetch, userSearch]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => loadAll(controller.signal), userSearch ? 200 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadAll, userSearch]);

  const updateRole = async (id, role) => {
    setErr('');
    try {
      const res = await authFetch(`/api/admin/users/${id}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role })
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Could not update user role');
      }
      setNotice(`Updated user #${id} role to ${role}.`);
      loadAll();
    } catch (e) {
      setErr(e.message || 'Could not update user role');
    }
  };

  const toggleUserStatus = async (id, enabled) => {
    setErr('');
    try {
      const res = await authFetch(`/api/admin/users/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled })
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Could not update user status');
      }
      setNotice(`User #${id} ${enabled ? 'reactivated' : 'suspended'}.`);
      loadAll();
    } catch (e) {
      setErr(e.message || 'Could not update user status');
    }
  };

  const forceClose = async (roomCode) => {
    setErr('');
    try {
      const res = await authFetch(`/api/admin/rooms/${encodeURIComponent(roomCode)}/close`, { method: 'POST' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Could not close room');
      }
      setNotice(`Room ${roomCode} closed.`);
      loadAll();
    } catch (e) {
      setErr(e.message || 'Could not close room');
    }
  };

  const removeReported = async (roomCode, msgId) => {
    setErr('');
    try {
      const res = await authFetch(`/api/admin/rooms/${encodeURIComponent(roomCode)}/chat/${msgId}`, { method: 'DELETE' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Could not remove chat message');
      }
      setNotice(`Removed chat message #${msgId}.`);
      loadAll();
    } catch (e) {
      setErr(e.message || 'Could not remove chat message');
    }
  };

  return (
    <Container fluid="xl" className="my-4 px-3 px-md-4">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4 pb-2" style={{ borderBottom: '1px solid #243356' }}>
        <div>
          <span className="ipl-badge-role mb-1">ADMINISTRATION</span>
          <h1 className="ipl-player-name" style={{ fontSize: '2.1rem' }}>Admin Dashboard</h1>
        </div>
        <button type="button" className="ipl-btn-ghost" onClick={loadAll}>Refresh All</button>
      </div>

      {notice && <div className="alert alert-success py-2 small">{notice}</div>}
      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      <Row className="g-3 mb-4">
        <Col lg="7">
          <div className="ipl-panel p-3 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2 gap-2">
              <h5 className="ipl-display fw-bold mb-0" style={{ color: '#FFD700' }}>Users ({users.length})</h5>
              <input
                className="form-control form-control-sm ipl-input"
                style={{ maxWidth: '220px' }}
                placeholder="Search name or email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="table table-dark table-borderless table-sm align-middle mb-0" style={{ background: 'transparent' }}>
                <thead><tr style={{ color: '#FFD700', borderBottom: '1px solid #243356' }}><th>Name</th><th>Email</th><th>Role</th><th>Action</th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} style={{ borderBottom: '1px solid #1E293B' }}>
                      <td>{u.fullName}</td>
                      <td className="small text-secondary">{u.email}</td>
                      <td>
                        <select className="form-select form-select-sm ipl-input" style={{ width: '130px' }} value={u.role} onChange={(e) => updateRole(u.id, e.target.value)}>
                          <option value="PARTICIPANT" style={{ background: '#0A1128' }}>PARTICIPANT</option>
                          <option value="HOST" style={{ background: '#0A1128' }}>HOST</option>
                          <option value="ADMIN" style={{ background: '#0A1128' }}>ADMIN</option>
                        </select>
                      </td>
                      <td>
                        <button type="button" className="btn btn-outline-warning btn-sm" onClick={() => toggleUserStatus(u.id, false)}>Suspend</button>{' '}
                        <button type="button" className="btn btn-outline-success btn-sm" onClick={() => toggleUserStatus(u.id, true)}>Activate</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Col>

        <Col lg="5">
          <div className="ipl-panel p-3 h-100">
            <h5 className="ipl-display fw-bold mb-2" style={{ color: '#FFD700' }}>Reported Chat Messages ({reported.length})</h5>
            {reported.length === 0 ? (
              <p className="small text-secondary mb-0">No reported messages.</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {reported.map((m) => (
                  <div key={m.id} className="p-2 rounded" style={{ background: 'rgba(6,11,26,0.7)', border: '1px solid #243356' }}>
                    <div className="small text-white"><strong>{m.senderName}</strong> in {m.roomCode}</div>
                    <div className="small text-secondary">{m.content}</div>
                    <div className="small text-warning">Reason: {m.reportReason}</div>
                    <button type="button" className="btn btn-outline-danger btn-sm mt-1" onClick={() => removeReported(m.roomCode, m.id)}>Remove Message</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Col>
      </Row>

      <Row className="g-3">
        <Col lg="6">
          <div className="ipl-panel p-3 h-100">
            <h5 className="ipl-display fw-bold mb-2" style={{ color: '#FFD700' }}>All Auction Rooms ({rooms.length})</h5>
            <div className="d-flex flex-column gap-2">
              {rooms.map((r) => (
                <div key={r.id} className="p-2 px-3 rounded d-flex justify-content-between align-items-center" style={{ background: 'rgba(6,11,26,0.6)', border: '1px solid #243356' }}>
                  <div>
                    <div className="text-white fw-semibold">{r.title} <span className="small text-warning">({r.roomCode})</span></div>
                    <div className="small text-secondary">{r.status} · Host: {r.hostName} {r.isPrivate ? '· PRIVATE' : ''}</div>
                  </div>
                  {r.status !== 'COMPLETED' && (
                    <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => forceClose(r.roomCode)}>Close</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Col>
        <Col lg="6">
          <div className="ipl-panel p-3 h-100">
            <h5 className="ipl-display fw-bold mb-2" style={{ color: '#FFD700' }}>Audit Log ({logs.length})</h5>
            <div className="d-flex flex-column gap-2" style={{ maxHeight: '260px', overflowY: 'auto' }}>
              {logs.length === 0 ? (
                <p className="small text-secondary mb-0">No administrative actions logged yet.</p>
              ) : (
                logs.map((l) => (
                  <div key={l.id} className="p-2 rounded small" style={{ background: 'rgba(6,11,26,0.6)', border: '1px solid #243356' }}>
                    <strong className="text-warning">{l.action}</strong> · <span className="text-white">{l.adminEmail}</span>
                    <div className="text-secondary">{l.details}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default AdminDashboardPage;
