import React, { useContext, useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../contexts/UserContextProvider';

const ProfilePage = () => {
  const { user, logout, authFetch, hasRole } = useContext(UserContext);
  const navigate = useNavigate();

  const [adminUsers, setAdminUsers] = useState([]);
  const [adminMsg, setAdminMsg] = useState('');
  const [adminErr, setAdminErr] = useState('');

  const loadAdminUsers = useCallback(async () => {
    if (!hasRole('ADMIN')) return;
    setAdminErr('');
    try {
      const res = await authFetch('/api/admin/users');
      if (!res.ok) throw new Error('Unable to load user directory');
      setAdminUsers(await res.json());
    } catch (err) {
      setAdminErr(err.message);
    }
  }, [authFetch, hasRole]);

  useEffect(() => {
    loadAdminUsers();
  }, [loadAdminUsers]);

  const handleRoleChange = async (userId, nextRole) => {
    setAdminMsg('');
    setAdminErr('');
    try {
      const res = await authFetch(`/api/admin/users/${userId}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Role update failed');
      setAdminUsers((prev) => prev.map((u) => (u.id === userId ? data : u)));
      setAdminMsg(`Updated ${data.fullName} to ${data.role}.`);
    } catch (err) {
      setAdminErr(err.message);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (!user) return null;

  return (
    <Container className="my-4 px-3">
      <Row className="g-4">
        <Col lg="5">
          <div className="ipl-stage-card p-4">
            <span className="ipl-badge-role mb-2">{user.role}</span>
            <h1 className="ipl-player-name" style={{ fontSize: '2.1rem' }}>{user.fullName}</h1>
            <p style={{ color: '#A3B3CE', fontSize: '0.92rem' }}>{user.email}</p>
            <hr className="ipl-divider my-3" />

            <div className="small d-flex flex-column gap-2 mb-4" style={{ color: '#CBD5E1' }}>
              <div>User ID: <strong className="text-white">#{user.id}</strong></div>
              <div>Role: <strong style={{ color: '#FFD700' }}>{user.role}</strong></div>
              <div>
                Joined:{' '}
                <strong className="text-white">
                  {user.createdAt ? new Date(user.createdAt).toLocaleString() : '—'}
                </strong>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-2">
              {hasRole('HOST', 'ADMIN') && (
                <Link to="/host/dashboard" className="ipl-btn-gold text-decoration-none">
                  Host Dashboard
                </Link>
              )}
              <Link to="/participant/dashboard" className="ipl-btn-ghost text-decoration-none">
                Participant Dashboard
              </Link>
              <button type="button" className="btn btn-outline-danger btn-sm" onClick={handleLogout}>
                Sign Out
              </button>
            </div>
          </div>
        </Col>

        <Col lg="7">
          {hasRole('ADMIN') ? (
            <div className="ipl-panel p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 className="ipl-display fw-bold mb-0" style={{ color: '#FFD700' }}>
                  Admin · User Role Management
                </h4>
                <button type="button" className="ipl-btn-ghost" onClick={loadAdminUsers}>
                  Refresh
                </button>
              </div>
              {adminMsg && <div className="alert alert-success py-2 small">{adminMsg}</div>}
              {adminErr && <div className="alert alert-danger py-2 small">{adminErr}</div>}
              <div style={{ overflowX: 'auto' }}>
                <table className="table table-dark table-borderless align-middle mb-0" style={{ background: 'transparent' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #243356', color: '#FFD700' }}>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminUsers.map((u) => (
                      <tr key={u.id} style={{ borderBottom: '1px solid #1E293B' }}>
                        <td className="fw-semibold">{u.fullName}</td>
                        <td style={{ color: '#A3B3CE', fontSize: '0.84rem' }}>{u.email}</td>
                        <td>
                          <select
                            className="form-select form-select-sm ipl-input"
                            style={{ width: '150px' }}
                            value={u.role}
                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          >
                            <option value="PARTICIPANT" style={{ background: '#0A1128' }}>PARTICIPANT</option>
                            <option value="HOST" style={{ background: '#0A1128' }}>HOST</option>
                            <option value="ADMIN" style={{ background: '#0A1128' }}>ADMIN</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="ipl-panel p-4">
              <h4 className="ipl-display fw-bold mb-2" style={{ color: '#FFD700' }}>Account Security</h4>
              <ul className="mb-0 small d-flex flex-column gap-2" style={{ color: '#CBD5E1' }}>
                <li>Passwords are stored exclusively as <strong>BCrypt</strong> hashes.</li>
                <li>Authentication uses signed, expiring <strong>JWT Bearer tokens</strong>.</li>
                <li>Signing out revokes your active token server-side so it cannot be reused.</li>
                <li>Need HOST privileges to create rooms? Contact an administrator to promote your account.</li>
              </ul>
            </div>
          )}
        </Col>
      </Row>
    </Container>
  );
};

export default ProfilePage;
