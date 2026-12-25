import React, { useContext, useState } from 'react';
import { AuctionContext } from '../../contexts/AuctionContextProvider';
import { Row, Col, Card, CardImg, CardBody } from 'reactstrap';
import { ROLES, formatINRShort } from '../../data/iplData';

const STATUS_FILTERS = ['ALL', 'LIVE', 'UPCOMING', 'SOLD', 'UNSOLD'];

const ItemList = () => {
  const {
    filteredPlayers,
    currentPlayerId,
    selectPlayerForStage,
    getLeadingBid,
    getTeamById
  } = useContext(AuctionContext);

  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [onlyOverseas, setOnlyOverseas] = useState(false);

  const visiblePlayers = filteredPlayers.filter((p) => {
    if (roleFilter !== 'ALL' && p.role !== roleFilter) return false;
    if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
    if (onlyOverseas && !p.isOverseas) return false;
    return true;
  });

  const handleSelect = (playerId) => {
    selectPlayerForStage(playerId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="mt-4">
      {/* Pool Header & Filters */}
      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-3 pb-2" style={{ borderBottom: '1px solid #243356' }}>
        <div>
          <h2 className="ipl-display fw-bold mb-0" style={{ color: '#F8FAFC', fontSize: '1.75rem' }}>
            Player Draft Pool <span style={{ color: '#FFD700' }}>({visiblePlayers.length})</span>
          </h2>
          <span style={{ color: '#6C7FA0', fontSize: '0.82rem' }}>
            Click any player card to send them to the Center Stage spotlight
          </span>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className={`ipl-filter-chip ${roleFilter === 'ALL' ? 'is-active' : ''}`}
            onClick={() => setRoleFilter('ALL')}
          >
            All Roles
          </button>
          {ROLES.map((role) => (
            <button
              key={role}
              type="button"
              className={`ipl-filter-chip ${roleFilter === role ? 'is-active' : ''}`}
              onClick={() => setRoleFilter(role)}
            >
              {role}
            </button>
          ))}
          <button
            type="button"
            className={`ipl-filter-chip ${onlyOverseas ? 'is-active' : ''}`}
            onClick={() => setOnlyOverseas((prev) => !prev)}
          >
            ✈ Overseas
          </button>
        </div>
      </div>

      {/* Status Filter Strip */}
      <div className="d-flex flex-wrap gap-2 mb-3">
        {STATUS_FILTERS.map((st) => (
          <button
            key={st}
            type="button"
            className={`ipl-filter-chip ${statusFilter === st ? 'is-active' : ''}`}
            style={{ fontSize: '0.78rem', padding: '0.22rem 0.65rem' }}
            onClick={() => setStatusFilter(st)}
          >
            {st}
          </button>
        ))}
      </div>

      <Row className="g-3">
        {visiblePlayers.length > 0 ? (
          visiblePlayers.map((player) => {
            const isOnStage = player.id === currentPlayerId;
            const leading = getLeadingBid(player.id);
            const displayTeam = player.soldToTeamId
              ? getTeamById(player.soldToTeamId)
              : leading
                ? getTeamById(leading.teamId)
                : null;
            const displayPrice = player.status === 'SOLD'
              ? player.soldPrice
              : leading
                ? leading.amount
                : player.basePrice;

            return (
              <Col xl="3" lg="4" md="6" sm="12" key={player.id}>
                <Card
                  className={`ipl-player-card ${isOnStage ? 'is-on-stage' : ''}`}
                  onClick={() => handleSelect(player.id)}
                >
                  <div className="position-relative">
                    <CardImg
                      top
                      className="ipl-player-card-img"
                      src={player.image}
                      alt={player.name}
                    />
                    <div
                      className="position-absolute d-flex justify-content-between align-items-center"
                      style={{ bottom: '0.5rem', left: '0.5rem', right: '0.5rem' }}
                    >
                      <span
                        className="ipl-display px-2 py-0 rounded fw-bold"
                        style={{
                          fontSize: '0.74rem',
                          letterSpacing: '0.08em',
                          background:
                            player.status === 'SOLD'
                              ? '#10B981'
                              : player.status === 'LIVE'
                                ? '#FFD700'
                                : player.status === 'UNSOLD'
                                  ? '#475569'
                                  : 'rgba(10, 17, 40, 0.88)',
                          color:
                            player.status === 'SOLD' || player.status === 'LIVE'
                              ? '#0A1128'
                              : '#F8FAFC',
                          border: '1px solid rgba(255,255,255,0.18)'
                        }}
                      >
                        {player.status === 'LIVE' ? 'ON STAGE' : player.status}
                      </span>

                      {displayTeam && (
                        <span
                          className="ipl-team-badge"
                          style={{
                            width: 26,
                            height: 26,
                            fontSize: '0.72rem',
                            background: displayTeam.primaryColor,
                            color: displayTeam.textColor,
                            border: `1px solid ${displayTeam.secondaryColor}`
                          }}
                        >
                          {displayTeam.shortName}
                        </span>
                      )}
                    </div>
                  </div>

                  <CardBody className="p-3 d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                        <h5 className="ipl-display fw-bold mb-0" style={{ color: '#F8FAFC', fontSize: '1.35rem', lineHeight: 1.05 }}>
                          {player.name}
                        </h5>
                        <span style={{ color: '#6C7FA0', fontSize: '0.75rem', fontWeight: 600 }}>
                          #{player.jersey}
                        </span>
                      </div>
                      <div className="d-flex flex-wrap gap-1 mb-2">
                        <span className="ipl-badge-role" style={{ fontSize: '0.72rem', padding: '0.1rem 0.45rem' }}>
                          {player.role}
                        </span>
                        {player.isOverseas ? (
                          <span className="ipl-badge-overseas" style={{ fontSize: '0.7rem', padding: '0.1rem 0.45rem' }}>
                            ✈ {player.country}
                          </span>
                        ) : (
                          <span className="ipl-badge-india" style={{ fontSize: '0.7rem', padding: '0.1rem 0.45rem' }}>
                            India
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="d-flex justify-content-between text-center py-2 px-1 rounded mb-2" style={{ background: 'rgba(6, 11, 26, 0.72)', border: '1px solid #243356' }}>
                        <div className="flex-fill">
                          <span className="ipl-stat-label" style={{ fontSize: '0.58rem' }}>MAT</span>
                          <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.05rem', color: '#F8FAFC' }}>
                            {player.stats.matches}
                          </span>
                        </div>
                        <div className="flex-fill" style={{ borderLeft: '1px solid #243356', borderRight: '1px solid #243356' }}>
                          <span className="ipl-stat-label" style={{ fontSize: '0.58rem' }}>SR</span>
                          <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.05rem', color: '#FFD700' }}>
                            {player.stats.strikeRate ?? '—'}
                          </span>
                        </div>
                        <div className="flex-fill">
                          <span className="ipl-stat-label" style={{ fontSize: '0.58rem' }}>ECON</span>
                          <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.05rem', color: '#38BDF8' }}>
                            {player.stats.economy ?? '—'}
                          </span>
                        </div>
                      </div>

                      <div className="d-flex justify-content-between align-items-end">
                        <div>
                          <span className="ipl-stat-label" style={{ fontSize: '0.6rem' }}>
                            {player.status === 'SOLD' ? 'Sold For' : leading ? 'Current Bid' : 'Base Price'}
                          </span>
                          <span
                            className="ipl-display fw-bold ipl-tabular"
                            style={{
                              fontSize: '1.3rem',
                              color: player.status === 'SOLD' ? '#10B981' : '#FFD700',
                              lineHeight: 1
                            }}
                          >
                            {formatINRShort(displayPrice)}
                          </span>
                        </div>
                        <span
                          className="ipl-display fw-bold"
                          style={{ fontSize: '0.78rem', color: isOnStage ? '#FFD700' : '#A3B3CE' }}
                        >
                          {isOnStage ? 'ON STAGE ●' : 'SPOTLIGHT →'}
                        </span>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              </Col>
            );
          })
        ) : (
          <Col xs="12">
            <div className="ipl-panel p-5 text-center">
              <p className="ipl-display fw-bold mb-1" style={{ color: '#F8FAFC', fontSize: '1.5rem' }}>
                No matching players in pool
              </p>
              <p className="mb-0" style={{ color: '#6C7FA0', fontSize: '0.88rem' }}>
                Adjust your search or role/status filters to view available players.
              </p>
            </div>
          </Col>
        )}
      </Row>
    </div>
  );
};

export default ItemList;
