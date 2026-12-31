import React, { useContext, useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../contexts/UserContextProvider';
import { ThemeContext } from '../contexts/ThemeContextProvider';

const ProfilePage = () => {
  const { user, logout, authFetch, hasRole, refreshProfile } = useContext(UserContext);
  const { theme, setTheme } = useContext(ThemeContext);
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [isPublicProfile, setIsPublicProfile] = useState(true);
  const [notifyOutbid, setNotifyOutbid] = useState(true);
  const [notifyRoomStart, setNotifyRoomStart] = useState(true);
  const [notifyWon, setNotifyWon] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [avatarVersion, setAvatarVersion] = useState(0);

  const loadProfile = useCallback(async () => {
    try {
      const res = await authFetch('/api/users/me/profile');
      if (res.ok) {
        const data = await res.json();
        setProfile(data);
        setFullName(data.fullName || '');
        setBio(data.bio || '');
        setIsPublicProfile(Boolean(data.isPublicProfile));
        setNotifyOutbid(Boolean(data.notifyOutbid));
        setNotifyRoomStart(Boolean(data.notifyRoomStart));
        setNotifyWon(Boolean(data.notifyWon));
        if (data.themePreference) setTheme(data.themePreference);
      }
    } catch {
      // Ignore transient error
    }
  }, [authFetch, setTheme]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const res = await authFetch('/api/users/me/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          bio,
          isPublicProfile,
          notifyOutbid,
          notifyRoomStart,
          notifyWon,
          themePreference: theme
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Update failed');
      setProfile(data);
      setMsg('Profile preferences saved.');
      refreshProfile();
    } catch (error) {
      setErr(error.message);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg('');
    setErr('');
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await authFetch('/api/users/me/avatar', { method: 'POST', body: formData });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Avatar upload failed');
      setMsg('Profile picture updated!');
      setAvatarVersion((v) => v + 1);
      loadProfile();
    } catch (error) {
      setErr(error.message);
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
          <div className="ipl-stage-card p-4 text-center">
            {profile?.hasAvatar && (
              <img
                src={avatarVersion ? `${profile.avatarUrl}?v=${avatarVersion}` : profile.avatarUrl}
                alt={user.fullName}
                style={{ width: 92, height: 92, borderRadius: '50%', objectFit: 'cover', border: '3px solid #FFD700', marginBottom: 12 }}
              />
            )}
            <div className="mb-2"><span className="ipl-badge-role">{user.role}</span></div>
            <h1 className="ipl-player-name" style={{ fontSize: '2rem' }}>{profile?.fullName || user.fullName}</h1>
            <p className="small" style={{ color: '#A3B3CE' }}>{user.email}</p>

            <label className="ipl-btn-ghost d-inline-block mb-3" style={{ cursor: 'pointer' }}>
              Upload Avatar (PNG/JPG/WEBP)
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={handleAvatarUpload} />
            </label>

            <div className="d-flex justify-content-center flex-wrap gap-2 mb-3">
              {(profile?.achievements || []).map((a) => (
                <span key={a} className="badge bg-warning text-dark">{a}</span>
              ))}
            </div>

            <div className="d-flex flex-wrap justify-content-center gap-2">
              {hasRole('ADMIN') && (
                <Link to="/admin" className="ipl-btn-gold text-decoration-none">Admin Dashboard</Link>
              )}
              {hasRole('HOST', 'ADMIN') && (
                <Link to="/analytics" className="ipl-btn-ghost text-decoration-none">Analytics</Link>
              )}
              <button type="button" className="btn btn-outline-danger btn-sm" onClick={handleLogout}>Sign Out</button>
            </div>
          </div>
        </Col>

        <Col lg="7">
          <div className="ipl-panel p-4">
            <h4 className="ipl-display fw-bold mb-3" style={{ color: '#FFD700' }}>Edit Profile &amp; Preferences</h4>
            {msg && <div className="alert alert-success py-2 small">{msg}</div>}
            {err && <div className="alert alert-danger py-2 small">{err}</div>}
            <form onSubmit={handleSave}>
              <div className="mb-3">
                <label className="ipl-label">Display Name</label>
                <input className="form-control ipl-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div className="mb-3">
                <label className="ipl-label">Bio</label>
                <textarea rows="2" className="form-control ipl-input" maxLength={400} value={bio} onChange={(e) => setBio(e.target.value)} />
              </div>
              <div className="mb-3">
                <label className="ipl-label">Theme</label>
                <select className="form-select ipl-input" value={theme} onChange={(e) => setTheme(e.target.value)}>
                  <option value="dark" style={{ background: '#0A1128' }}>Dark Mode</option>
                  <option value="light" style={{ background: '#0A1128' }}>Light Mode</option>
                </select>
              </div>
              <div className="d-flex flex-column gap-2 mb-4 small" style={{ color: '#CBD5E1' }}>
                <label><input type="checkbox" className="form-check-input me-2" checked={isPublicProfile} onChange={(e) => setIsPublicProfile(e.target.checked)} />Public profile visible on leaderboard</label>
                <label><input type="checkbox" className="form-check-input me-2" checked={notifyOutbid} onChange={(e) => setNotifyOutbid(e.target.checked)} />Notify me when outbid</label>
                <label><input type="checkbox" className="form-check-input me-2" checked={notifyRoomStart} onChange={(e) => setNotifyRoomStart(e.target.checked)} />Notify me when watched rooms start</label>
                <label><input type="checkbox" className="form-check-input me-2" checked={notifyWon} onChange={(e) => setNotifyWon(e.target.checked)} />Notify me when I win an item</label>
              </div>
              <button type="submit" className="ipl-btn-gold">Save Changes</button>
            </form>
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default ProfilePage;
