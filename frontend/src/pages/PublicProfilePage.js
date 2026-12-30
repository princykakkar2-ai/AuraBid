import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Container } from 'reactstrap';

const PublicProfilePage = () => {
  const { userId } = useParams();
  const [profile, setProfile] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    fetch(`/api/users/${encodeURIComponent(userId)}/public`)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.message || 'Profile unavailable');
        setProfile(body);
      })
      .catch((e) => setErr(e.message));
  }, [userId]);

  if (err) {
    return (
      <Container className="my-5 text-center">
        <div className="ipl-panel p-5 mx-auto" style={{ maxWidth: '500px' }}>
          <h3 className="text-white mb-2">Profile Unavailable</h3>
          <p className="text-secondary">{err}</p>
          <Link to="/leaderboard" className="ipl-btn-gold text-decoration-none">Back to Leaderboard</Link>
        </div>
      </Container>
    );
  }

  if (!profile) return <Container className="my-5 text-center"><div className="spinner-border text-warning" /></Container>;

  return (
    <Container className="my-4" style={{ maxWidth: '720px' }}>
      <div className="ipl-stage-card p-4 p-md-5 text-center">
        {profile.hasAvatar && (
          <img
            src={profile.avatarUrl}
            alt={profile.fullName}
            style={{ width: 96, height: 96, borderRadius: '50%', objectFit: 'cover', border: '3px solid #FFD700', marginBottom: 12 }}
          />
        )}
        <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>{profile.fullName}</h1>
        <p style={{ color: '#A3B3CE' }}>{profile.bio || 'No bio added yet.'}</p>

        <div className="d-flex justify-content-center flex-wrap gap-3 my-3">
          <div className="ipl-panel px-3 py-2"><span className="ipl-stat-label">Items Won</span><div className="fw-bold text-warning">{profile.stats?.itemsWon}</div></div>
          <div className="ipl-panel px-3 py-2"><span className="ipl-stat-label">Rooms Hosted</span><div className="fw-bold text-info">{profile.stats?.roomsHosted}</div></div>
          <div className="ipl-panel px-3 py-2"><span className="ipl-stat-label">Gross Winning Bids</span><div className="fw-bold text-success">{Number(profile.stats?.totalWinningBidValue || 0).toLocaleString()}</div></div>
        </div>

        <div className="d-flex justify-content-center flex-wrap gap-2 mt-3">
          {(profile.achievements || []).map((a) => (
            <span key={a} className="badge bg-warning text-dark px-3 py-2">{a}</span>
          ))}
        </div>
      </div>
    </Container>
  );
};

export default PublicProfilePage;
