import React, { useContext } from 'react';
import { Routes, Route, NavLink, Link } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import AuctionContextProvider, { AuctionContext } from '../contexts/AuctionContextProvider';
import CenterStage from '../components/ipl/CenterStage';
import FranchiseLeaderboard from '../components/ipl/FranchiseLeaderboard';
import ItemList from '../components/ipl/ItemList';
import ActionBar from '../components/ipl/ActionBar';
import FranchiseSquads from '../components/ipl/FranchiseSquads';
import AddPlayer from '../components/ipl/AddPlayer';
import PlayerDetail from '../components/ipl/PlayerDetail';

const IplArena = () => (
  <>
    <Container fluid="xl" className="px-3 px-md-4 mt-3">
      <Row className="g-3 align-items-stretch">
        <Col lg="8" xl="8">
          <CenterStage />
        </Col>
        <Col lg="4" xl="4">
          <FranchiseLeaderboard />
        </Col>
      </Row>
      <ItemList />
    </Container>
    <ActionBar />
  </>
);

const IplDemoHeader = () => {
  const { ticker, searchQuery, setSearchQuery, activeTeam } = useContext(AuctionContext);
  const tickerLoop = [...ticker, ...ticker];

  return (
    <div>
      {/* Compact Demo Mode Banner */}
      <div
        role="status"
        style={{
          background: 'rgba(245, 158, 11, 0.14)',
          borderBottom: '1px solid rgba(245, 158, 11, 0.45)',
          color: '#FDE68A',
          fontSize: '0.84rem'
        }}
      >
        <Container className="px-3 py-2 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span
              className="px-2 py-0 rounded fw-bold"
              style={{
                background: '#F59E0B',
                color: '#0A1128',
                fontSize: '0.72rem',
                letterSpacing: '0.06em',
                textTransform: 'uppercase'
              }}
            >
              Demo Mode
            </span>
            <span>Demo Mode: Local simulation only (not persisted to PostgreSQL)</span>
          </div>
          <Link to="/" style={{ color: '#FDE68A', fontSize: '0.82rem', fontWeight: 600 }}>
            ← Back to Live Auctions
          </Link>
        </Container>
      </div>

      {/* IPL Simulator Sub-navigation */}
      <div style={{ background: 'rgba(6, 11, 26, 0.72)', borderBottom: '1px solid #243356' }}>
        <Container className="px-3 py-2 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="d-flex align-items-center flex-wrap gap-2">
            <NavLink
              to="/demo/ipl"
              end
              className={({ isActive }) => `ipl-filter-chip text-decoration-none ${isActive ? 'is-active' : ''}`}
            >
              IPL Arena
            </NavLink>
            <NavLink
              to="/demo/ipl/squads"
              className={({ isActive }) => `ipl-filter-chip text-decoration-none ${isActive ? 'is-active' : ''}`}
            >
              {activeTeam ? `${activeTeam.shortName} Squad` : 'Squads'}
            </NavLink>
            <NavLink
              to="/demo/ipl/add-player"
              className={({ isActive }) => `ipl-filter-chip text-decoration-none ${isActive ? 'is-active' : ''}`}
            >
              Add Player
            </NavLink>
          </div>

          <input
            className="form-control ipl-search-input"
            style={{ maxWidth: '280px' }}
            type="search"
            placeholder="Filter players, country, role..."
            aria-label="Filter IPL players"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoComplete="off"
          />
        </Container>
      </div>

      {/* Scrolling Live Ticker (scoped to IPL Demo) */}
      <div className="ipl-ticker-bar">
        <div className="ipl-ticker-label">DEMO TICKER</div>
        <div className="ipl-ticker-viewport">
          <div className="ipl-ticker-track">
            {tickerLoop.map((item, idx) => (
              <span className="ipl-ticker-item" key={`${item.id}-${idx}`}>
                <span
                  style={{
                    color:
                      item.type === 'SOLD'
                        ? '#10B981'
                        : item.type === 'UNSOLD'
                          ? '#94A3B8'
                          : item.type === 'BID'
                            ? '#FFD700'
                            : '#38BDF8'
                  }}
                >
                  ●
                </span>
                {item.text}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const IplDemo = () => {
  return (
    <AuctionContextProvider>
      <IplDemoHeader />
      <Routes>
        <Route index element={<IplArena />} />
        <Route path="squads" element={<FranchiseSquads />} />
        <Route path="add-player" element={<AddPlayer />} />
        <Route path="player/:id" element={<PlayerDetail />} />
      </Routes>
    </AuctionContextProvider>
  );
};

export default IplDemo;
