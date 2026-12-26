import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Container } from 'reactstrap';

const MyAuctions = () => {
  const [rooms] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('aurabid_my_rooms') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  return (
    <Container className="my-4 px-3">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <span className="ipl-badge-role mb-1">Recent Activity</span>
          <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>
            My Rooms
          </h1>
          <p className="mb-0" style={{ color: '#A3B3CE', fontSize: '0.88rem' }}>
            Rooms you have created or visited in this browser session.
          </p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Link to="/newauction" className="ipl-btn-gold text-decoration-none">
            + Create Room
          </Link>
          <a
            href="http://localhost:9000/h2-console"
            target="_blank"
            rel="noreferrer"
            className="ipl-btn-ghost text-decoration-none"
          >
            H2 Console ↗
          </a>
        </div>
      </div>

      <div className="ipl-panel overflow-hidden">
        {rooms.length === 0 ? (
          <div className="p-5 text-center">
            <p className="ipl-display fw-bold mb-1" style={{ color: '#F8FAFC', fontSize: '1.5rem' }}>
              No rooms visited yet
            </p>
            <p className="mb-3" style={{ color: '#A3B3CE', fontSize: '0.9rem' }}>
              Enter the seeded <strong>IPL-2026</strong> room or create a brand-new room.
            </p>
            <div className="d-flex justify-content-center gap-2 flex-wrap">
              <Link to="/room/IPL-2026" className="ipl-btn-gold text-decoration-none">
                Open IPL-2026
              </Link>
              <Link to="/newauction" className="ipl-btn-ghost text-decoration-none">
                Create Room
              </Link>
            </div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table table-dark table-borderless mb-0 align-middle" style={{ background: 'transparent' }}>
              <thead>
                <tr style={{ background: 'rgba(6, 11, 26, 0.9)', borderBottom: '1px solid #FFD700', color: '#FFD700' }}>
                  <th className="py-3 ps-4">Room Code</th>
                  <th className="py-3">Title</th>
                  <th className="py-3">Role</th>
                  <th className="py-3 pe-4 text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((r) => (
                  <tr key={r.roomCode} style={{ borderBottom: '1px solid #243356' }}>
                    <td className="py-3 ps-4 ipl-display fw-bold" style={{ color: '#FFD700' }}>
                      {r.roomCode}
                    </td>
                    <td style={{ color: '#F8FAFC' }}>{r.title}</td>
                    <td><span className="ipl-badge-role" style={{ fontSize: '0.72rem' }}>{r.role}</span></td>
                    <td className="pe-4 text-end">
                      <Link to={`/room/${encodeURIComponent(r.roomCode)}`} className="ipl-btn-ghost text-decoration-none">
                        Open →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Container>
  );
};

export default MyAuctions;
