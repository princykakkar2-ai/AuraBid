import React, { useContext } from 'react';
import { Link } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { AuctionContext } from '../../contexts/AuctionContextProvider';
import { MAX_SQUAD_SIZE, MAX_OVERSEAS_SLOTS, formatINRShort } from '../../data/iplData';

const MyAuctions = () => {
  const { teams, activeTeamId, setActiveTeamId } = useContext(AuctionContext);
  const selectedTeam = teams.find((t) => t.id === activeTeamId) || teams[0];
  const spent = selectedTeam.squad.reduce((sum, p) => sum + p.boughtPrice, 0);
  const overseasLeft = MAX_OVERSEAS_SLOTS - selectedTeam.overseasCount;

  return (
    <Container className="my-4 px-3">
      {/* Franchise Tabs */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <span className="ipl-badge-role mb-1">Franchise War Room</span>
          <h1 className="ipl-player-name" style={{ fontSize: '2.3rem' }}>
            {selectedTeam.fullName}
          </h1>
        </div>
        <div className="d-flex flex-wrap gap-2">
          {teams.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTeamId(t.id)}
              className={`ipl-team-chip ${t.id === selectedTeam.id ? 'is-selected' : ''}`}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: t.primaryColor,
                  border: `1px solid ${t.secondaryColor}`
                }}
              />
              {t.shortName}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <Row className="g-3 mb-4">
        <Col md="3" xs="6">
          <div className="ipl-panel p-3 text-center">
            <span className="ipl-stat-label">Remaining Purse</span>
            <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '2rem', color: '#FFD700' }}>
              {formatINRShort(selectedTeam.purse)}
            </span>
          </div>
        </Col>
        <Col md="3" xs="6">
          <div className="ipl-panel p-3 text-center">
            <span className="ipl-stat-label">Total Spent</span>
            <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '2rem', color: '#38BDF8' }}>
              {formatINRShort(spent)}
            </span>
          </div>
        </Col>
        <Col md="3" xs="6">
          <div className="ipl-panel p-3 text-center">
            <span className="ipl-stat-label">Squad Size</span>
            <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '2rem', color: '#10B981' }}>
              {selectedTeam.squad.length}/{MAX_SQUAD_SIZE}
            </span>
          </div>
        </Col>
        <Col md="3" xs="6">
          <div className="ipl-panel p-3 text-center">
            <span className="ipl-stat-label">Overseas Slots Left</span>
            <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '2rem', color: overseasLeft === 0 ? '#EF4444' : '#FDBA74' }}>
              {overseasLeft}/{MAX_OVERSEAS_SLOTS}
            </span>
          </div>
        </Col>
      </Row>

      {/* Roster Table */}
      <div className="ipl-panel overflow-hidden">
        {selectedTeam.squad.length === 0 ? (
          <div className="p-5 text-center">
            <p className="ipl-display fw-bold mb-1" style={{ color: '#F8FAFC', fontSize: '1.6rem' }}>
              No players signed by {selectedTeam.name} yet
            </p>
            <p className="mb-3" style={{ color: '#A3B3CE', fontSize: '0.9rem' }}>
              Return to the auction arena, raise the {selectedTeam.shortName} paddle, and hammer a winning bid.
            </p>
            <Link to="/" className="ipl-btn-gold text-decoration-none d-inline-block">
              Go to Auction Arena
            </Link>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table table-dark table-borderless mb-0 align-middle" style={{ background: 'transparent' }}>
              <thead>
                <tr style={{ background: 'rgba(6, 11, 26, 0.9)', borderBottom: '1px solid #FFD700', fontFamily: 'var(--ipl-font-display)', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#FFD700' }}>
                  <th className="py-3 ps-4">#</th>
                  <th className="py-3">Player</th>
                  <th className="py-3">Role</th>
                  <th className="py-3">Origin</th>
                  <th className="py-3 pe-4 text-end">Winning Bid</th>
                </tr>
              </thead>
              <tbody>
                {selectedTeam.squad.map((p, idx) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #243356' }}>
                    <td className="ps-4 ipl-tabular" style={{ color: '#6C7FA0' }}>{idx + 1}</td>
                    <td className="py-3 ipl-display fw-bold" style={{ fontSize: '1.15rem', color: '#F8FAFC' }}>
                      {p.name}
                    </td>
                    <td><span className="ipl-badge-role" style={{ fontSize: '0.72rem' }}>{p.role}</span></td>
                    <td>
                      {p.isOverseas ? (
                        <span className="ipl-badge-overseas" style={{ fontSize: '0.72rem' }}>✈ {p.country}</span>
                      ) : (
                        <span className="ipl-badge-india" style={{ fontSize: '0.72rem' }}>India</span>
                      )}
                    </td>
                    <td className="pe-4 text-end ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.2rem', color: '#10B981' }}>
                      {formatINRShort(p.boughtPrice)}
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
