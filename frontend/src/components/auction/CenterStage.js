import React, { useContext } from 'react';
import { Link } from 'react-router-dom';
import { Row, Col } from 'reactstrap';
import { AuctionContext } from '../../contexts/AuctionContextProvider';
import { ANTI_SNIPE_SECONDS, formatINR, formatINRShort } from '../../data/iplData';

const GAVEL_META = {
  OPEN: { label: 'OPEN FOR BIDS', cls: 'ipl-gavel-bidding' },
  BIDDING: { label: 'LIVE BIDDING', cls: 'ipl-gavel-bidding' },
  GOING_ONCE: { label: 'GOING ONCE...', cls: 'ipl-gavel-once' },
  GOING_TWICE: { label: 'GOING TWICE...', cls: 'ipl-gavel-twice' },
  SOLD: { label: 'SOLD!', cls: 'ipl-gavel-sold' },
  UNSOLD: { label: 'UNSOLD', cls: 'ipl-gavel-unsold' }
};

const CenterStage = () => {
  const {
    currentPlayer,
    currentLeadingBid,
    gavelStage,
    secondsLeft,
    timerRunning,
    getTeamById,
    getPlayerBids,
    toggleTimer,
    finalizeCurrentPlayer,
    nextPlayerOnStage,
    resetAuction,
    players
  } = useContext(AuctionContext);

  if (!currentPlayer) return null;

  const leadingTeam = currentLeadingBid ? getTeamById(currentLeadingBid.teamId) : null;
  const soldTeam = currentPlayer.soldToTeamId ? getTeamById(currentPlayer.soldToTeamId) : null;
  const displayTeam = currentPlayer.status === 'SOLD' ? soldTeam : leadingTeam;
  const displayAmount = currentPlayer.status === 'SOLD'
    ? currentPlayer.soldPrice
    : currentLeadingBid
      ? currentLeadingBid.amount
      : currentPlayer.basePrice;

  const recentBids = getPlayerBids(currentPlayer.id).slice(0, 4);
  const gavel = GAVEL_META[gavelStage] || GAVEL_META.OPEN;

  // SVG countdown ring geometry (10s anti-snipe ring)
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(1, secondsLeft / ANTI_SNIPE_SECONDS));
  const strokeDashoffset = circumference * (1 - progress);
  const isUrgent = timerRunning && secondsLeft <= 6 && secondsLeft > 0;
  const ringColor = currentPlayer.status === 'SOLD'
    ? '#10B981'
    : isUrgent
      ? '#EF4444'
      : '#FFD700';

  const soldCount = players.filter((p) => p.status === 'SOLD').length;
  const remainingCount = players.filter((p) => p.status === 'UPCOMING' || p.status === 'LIVE').length;

  return (
    <div className="ipl-stage-card p-3 p-md-4 h-100">
      {/* Top Broadcast Strip */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className={`ipl-gavel-pill ${gavel.cls}`}>
            {gavel.label}
          </span>
          <span className="ipl-display" style={{ color: '#A3B3CE', fontSize: '0.88rem', fontWeight: 600 }}>
            Lot #{currentPlayer.id} &middot; {soldCount} Sold &middot; {remainingCount} Remaining
          </span>
        </div>

        <div className="d-flex align-items-center gap-2 flex-wrap">
          {currentPlayer.status === 'LIVE' && (
            <>
              <button type="button" className="ipl-btn-ghost" onClick={toggleTimer}>
                {timerRunning ? 'Pause Clock' : 'Start Clock'}
              </button>
              <button type="button" className="ipl-btn-emerald" onClick={finalizeCurrentPlayer}>
                {currentLeadingBid ? 'Hammer Sold' : 'Pass Unsold'}
              </button>
            </>
          )}
          <button type="button" className="ipl-btn-gold" onClick={nextPlayerOnStage}>
            Next Player
          </button>
          <button
            type="button"
            className="ipl-btn-ghost"
            onClick={resetAuction}
            title="Reset all franchises to ₹100 Cr"
          >
            Reset
          </button>
        </div>
      </div>

      <Row className="g-4 align-items-center">
        {/* Player Spotlight Artwork */}
        <Col md="5">
          <div className="ipl-stage-img-wrap">
            <img
              src={currentPlayer.image}
              alt={currentPlayer.name}
              className="ipl-stage-img"
            />
          </div>
        </Col>

        {/* Player Info, Live Bid & Anti-Snipe Ring */}
        <Col md="7">
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <span className="ipl-badge-role">{currentPlayer.role}</span>
            {currentPlayer.isOverseas ? (
              <span className="ipl-badge-overseas">✈ Overseas &middot; {currentPlayer.country}</span>
            ) : (
              <span className="ipl-badge-india">India</span>
            )}
            <span
              className="ipl-display px-2 py-1 rounded"
              style={{
                fontSize: '0.82rem',
                fontWeight: 700,
                color: '#A3B3CE',
                background: 'rgba(6, 11, 26, 0.7)',
                border: '1px solid #243356'
              }}
            >
              Base {formatINR(currentPlayer.basePrice)}
            </span>
          </div>

          <h1 className="ipl-player-name">{currentPlayer.name}</h1>
          <p className="mt-2 mb-3" style={{ color: '#A3B3CE', fontSize: '0.9rem', lineHeight: 1.45 }}>
            {currentPlayer.description}
          </p>

          {/* Key T20 Stats */}
          <Row className="g-2 mb-3">
            <Col xs="4">
              <div className="ipl-stat-box">
                <span className="ipl-stat-label">Matches</span>
                <span className="ipl-stat-value">{currentPlayer.stats.matches}</span>
              </div>
            </Col>
            <Col xs="4">
              <div className="ipl-stat-box">
                <span className="ipl-stat-label">Strike Rate</span>
                <span className="ipl-stat-value" style={{ color: '#FFD700' }}>
                  {currentPlayer.stats.strikeRate ?? '—'}
                </span>
              </div>
            </Col>
            <Col xs="4">
              <div className="ipl-stat-box">
                <span className="ipl-stat-label">Economy</span>
                <span className="ipl-stat-value" style={{ color: '#38BDF8' }}>
                  {currentPlayer.stats.economy ?? '—'}
                </span>
              </div>
            </Col>
          </Row>

          {/* Bid Display + Anti-Snipe Ring */}
          <div
            className="p-3 rounded-3 d-flex justify-content-between align-items-center gap-3 flex-wrap"
            style={{
              background: 'rgba(6, 11, 26, 0.82)',
              border: `1px solid ${currentPlayer.status === 'SOLD' ? 'rgba(16, 185, 129, 0.55)' : 'rgba(255, 215, 0, 0.35)'}`
            }}
          >
            <div>
              <span className="ipl-stat-label mb-1">
                {currentPlayer.status === 'SOLD'
                  ? 'Final Winning Bid'
                  : currentLeadingBid
                    ? 'Current Highest Bid'
                    : 'Opening Base Price'}
              </span>
              <div
                className="ipl-bid-amount"
                style={{ color: currentPlayer.status === 'SOLD' ? '#10B981' : '#FFD700' }}
              >
                {formatINRShort(displayAmount)}
              </div>

              {/* Leading Franchise Badge */}
              <div className="mt-2">
                {displayTeam ? (
                  <div className="d-inline-flex align-items-center gap-2">
                    <span
                      className="ipl-team-badge"
                      style={{
                        width: 30,
                        height: 30,
                        fontSize: '0.82rem',
                        background: displayTeam.primaryColor,
                        color: displayTeam.textColor,
                        border: `1.5px solid ${displayTeam.secondaryColor}`
                      }}
                    >
                      {displayTeam.shortName}
                    </span>
                    <span className="ipl-display fw-bold" style={{ color: '#F8FAFC', fontSize: '1.05rem' }}>
                      {currentPlayer.status === 'SOLD' ? `SOLD TO ${displayTeam.name}` : `${displayTeam.name} LEADING`}
                    </span>
                  </div>
                ) : (
                  <span className="ipl-display" style={{ color: '#6C7FA0', fontSize: '0.92rem', fontWeight: 600 }}>
                    Awaiting Opening Paddle
                  </span>
                )}
              </div>
            </div>

            {/* 10s Anti-Snipe Countdown Ring */}
            <div className={`ipl-ring-wrap ${isUrgent ? 'is-urgent' : ''}`}>
              <svg className="ipl-ring-svg" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke="#1E293B"
                  strokeWidth="7"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  style={{ transition: 'stroke-dashoffset 0.35s linear, stroke 0.25s ease' }}
                />
              </svg>
              <div className="ipl-ring-center">
                <span className="ipl-ring-num" style={{ color: ringColor }}>
                  {currentPlayer.status === 'SOLD' ? '✓' : currentPlayer.status === 'UNSOLD' ? '—' : secondsLeft}
                </span>
                <span className="ipl-ring-lbl">
                  {currentPlayer.status === 'SOLD' ? 'SOLD' : currentPlayer.status === 'UNSOLD' ? 'PASS' : 'ANTI-SNIPE'}
                </span>
              </div>
            </div>
          </div>

          {/* Mini Recent Bid History */}
          <div className="mt-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div className="d-flex align-items-center gap-2 flex-wrap">
              {recentBids.length > 0 ? (
                recentBids.map((b, idx) => (
                  <span
                    key={b.id}
                    className="px-2 py-1 rounded ipl-display ipl-tabular"
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      background: idx === 0 ? 'rgba(255, 215, 0, 0.16)' : 'rgba(17, 24, 39, 0.85)',
                      border: `1px solid ${idx === 0 ? '#FFD700' : '#243356'}`,
                      color: idx === 0 ? '#FFD700' : '#A3B3CE'
                    }}
                  >
                    {b.teamShort} {formatINRShort(b.amount)}
                  </span>
                ))
              ) : (
                <span style={{ color: '#6C7FA0', fontSize: '0.8rem' }}>
                  Select a franchise below and raise a paddle to start the 10s anti-snipe clock.
                </span>
              )}
            </div>
            <Link
              to={`/${encodeURIComponent(currentPlayer.name)}`}
              className="ipl-display fw-bold"
              style={{ color: '#38BDF8', textDecoration: 'none', fontSize: '0.88rem', letterSpacing: '0.07em' }}
            >
              Full Scouting Card →
            </Link>
          </div>
        </Col>
      </Row>
    </div>
  );
};

export default CenterStage;
