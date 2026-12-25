import React, { useContext, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { AuctionContext } from '../../contexts/AuctionContextProvider';
import {
  QUICK_BID_INCREMENTS,
  formatINR,
  formatINRShort
} from '../../data/iplData';
import ActionBar from './ActionBar';

const PlayerDetail = () => {
  const { id } = useParams();
  const {
    players,
    currentPlayer,
    selectPlayerForStage,
    getPlayerBids,
    getLeadingBid,
    getTeamById,
    activeTeam,
    canTeamBid,
    placeBid
  } = useContext(AuctionContext);

  const routeName = decodeURIComponent(id || '').toLowerCase();
  const player = players.find((p) => p.name.toLowerCase() === routeName) || currentPlayer;
  const [customBid, setCustomBid] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!player) {
    return (
      <Container className="py-5 text-center">
        <div className="ipl-panel p-5">
          <h2 className="ipl-display fw-bold text-white">Player Not Found</h2>
          <Link to="/demo/ipl" className="ipl-btn-gold d-inline-block mt-3 text-decoration-none">
            Back to Arena
          </Link>
        </div>
      </Container>
    );
  }

  const playerBids = getPlayerBids(player.id);
  const leading = getLeadingBid(player.id);
  const leadingTeam = player.soldToTeamId
    ? getTeamById(player.soldToTeamId)
    : leading
      ? getTeamById(leading.teamId)
      : null;
  const displayPrice = player.status === 'SOLD'
    ? player.soldPrice
    : leading
      ? leading.amount
      : player.basePrice;

  const submitCustomBid = (e) => {
    e.preventDefault();
    setErrorMsg('');
    const val = Math.round(Number(customBid));
    if (!customBid.trim() || Number.isNaN(val)) {
      setErrorMsg('Enter a valid bid amount in ₹ Lakhs (e.g. 250 = ₹2.50 Cr).');
      return;
    }
    const minReq = leading ? leading.amount + 1 : player.basePrice;
    if (val < minReq) {
      setErrorMsg(`Minimum bid required is ${formatINRShort(minReq)} (${minReq} L).`);
      return;
    }
    if (player.status !== 'LIVE') {
      selectPlayerForStage(player.id);
    }
    const check = canTeamBid(activeTeam, val, { ...player, status: 'LIVE' });
    if (!check.allowed) {
      setErrorMsg(check.reason);
      return;
    }
    placeBid(activeTeam.id, val, player.id);
    setCustomBid('');
  };

  return (
    <>
      <Container className="my-4 px-3">
        <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
          <Link to="/demo/ipl" className="ipl-btn-ghost text-decoration-none">
            ← Back to Arena
          </Link>
          {player.status !== 'LIVE' && player.status !== 'SOLD' && (
            <button
              type="button"
              className="ipl-btn-gold"
              onClick={() => selectPlayerForStage(player.id)}
            >
              Send to Center Stage
            </button>
          )}
        </div>

        <Row className="g-4">
          <Col lg="5">
            <div className="ipl-stage-card p-3 h-100">
              <div className="ipl-stage-img-wrap">
                <img src={player.image} alt={player.name} className="ipl-stage-img" style={{ height: '360px' }} />
              </div>
              <div className="mt-3">
                <div className="d-flex flex-wrap gap-2 mb-2">
                  <span className="ipl-badge-role">{player.role}</span>
                  {player.isOverseas ? (
                    <span className="ipl-badge-overseas">✈ Overseas &middot; {player.country}</span>
                  ) : (
                    <span className="ipl-badge-india">India</span>
                  )}
                </div>
                <h1 className="ipl-player-name">{player.name}</h1>
                <p className="mt-2 mb-0" style={{ color: '#A3B3CE', lineHeight: 1.55 }}>
                  {player.description}
                </p>
              </div>
            </div>
          </Col>

          <Col lg="4">
            <div className="ipl-panel p-4 h-100 d-flex flex-column">
              <span className="ipl-stat-label mb-1">
                {player.status === 'SOLD' ? 'Final Hammer Price' : leading ? 'Current Highest Bid' : 'Base Price'}
              </span>
              <div
                className="ipl-bid-amount mb-2"
                style={{ color: player.status === 'SOLD' ? '#10B981' : '#FFD700' }}
              >
                {formatINRShort(displayPrice)}
              </div>

              {leadingTeam ? (
                <div className="d-flex align-items-center gap-2 mb-3">
                  <span
                    className="ipl-team-badge"
                    style={{
                      width: 32,
                      height: 32,
                      fontSize: '0.84rem',
                      background: leadingTeam.primaryColor,
                      color: leadingTeam.textColor,
                      border: `1.5px solid ${leadingTeam.secondaryColor}`
                    }}
                  >
                    {leadingTeam.shortName}
                  </span>
                  <span className="ipl-display fw-bold" style={{ fontSize: '1.1rem', color: '#F8FAFC' }}>
                    {player.status === 'SOLD' ? `SOLD TO ${leadingTeam.fullName}` : `${leadingTeam.fullName} Leading`}
                  </span>
                </div>
              ) : (
                <p className="mb-3" style={{ color: '#6C7FA0', fontSize: '0.86rem' }}>
                  Opening base price: {formatINR(player.basePrice)}
                </p>
              )}

              <Row className="g-2 mb-4">
                <Col xs="4">
                  <div className="ipl-stat-box">
                    <span className="ipl-stat-label">Matches</span>
                    <span className="ipl-stat-value">{player.stats.matches}</span>
                  </div>
                </Col>
                <Col xs="4">
                  <div className="ipl-stat-box">
                    <span className="ipl-stat-label">Strike Rate</span>
                    <span className="ipl-stat-value" style={{ color: '#FFD700' }}>
                      {player.stats.strikeRate ?? '—'}
                    </span>
                  </div>
                </Col>
                <Col xs="4">
                  <div className="ipl-stat-box">
                    <span className="ipl-stat-label">Economy</span>
                    <span className="ipl-stat-value" style={{ color: '#38BDF8' }}>
                      {player.stats.economy ?? '—'}
                    </span>
                  </div>
                </Col>
              </Row>

              <hr className="ipl-divider my-2" />

              <form onSubmit={submitCustomBid} className="mt-auto pt-3">
                <label className="ipl-label">
                  Custom Bid in ₹ Lakhs (as {activeTeam.shortName})
                </label>
                <input
                  type="number"
                  className="form-control ipl-input ipl-tabular"
                  placeholder={`e.g. ${(leading ? leading.amount : player.basePrice) + 50} (= ${formatINRShort((leading ? leading.amount : player.basePrice) + 50)})`}
                  value={customBid}
                  onChange={(e) => setCustomBid(e.target.value)}
                  disabled={player.status === 'SOLD'}
                />
                <div className="d-flex gap-2 mt-2 flex-wrap">
                  {QUICK_BID_INCREMENTS.map((inc) => (
                    <button
                      key={inc.label}
                      type="button"
                      className="ipl-btn-ghost flex-fill"
                      style={{ fontSize: '0.78rem', padding: '0.3rem 0.5rem' }}
                      disabled={player.status === 'SOLD'}
                      onClick={() => setCustomBid(String((leading ? leading.amount : player.basePrice) + inc.value))}
                    >
                      {inc.label}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  className="ipl-btn-gold w-100 mt-3"
                  disabled={player.status === 'SOLD'}
                >
                  {player.status === 'SOLD' ? 'Player Already Sold' : `Raise Paddle (${activeTeam.shortName})`}
                </button>
                {errorMsg && <p className="ipl-alert-error mt-2 mb-0">{errorMsg}</p>}
              </form>
            </div>
          </Col>

          <Col lg="3">
            <div className="ipl-panel p-4 h-100">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h5 className="ipl-display fw-bold mb-0" style={{ color: '#FFD700', fontSize: '1.3rem' }}>
                  Bid Log
                </h5>
                <span className="ipl-tabular" style={{ color: '#6C7FA0', fontSize: '0.78rem' }}>
                  {playerBids.length} bids
                </span>
              </div>
              <hr className="ipl-divider my-2" />

              <div className="d-flex flex-column gap-2 mt-3" style={{ maxHeight: '380px', overflowY: 'auto' }}>
                {playerBids.length > 0 ? (
                  playerBids.map((bid, idx) => (
                    <div
                      key={bid.id}
                      className="p-2 px-3 rounded d-flex justify-content-between align-items-center"
                      style={{
                        background: idx === 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(6, 11, 26, 0.65)',
                        border: `1px solid ${idx === 0 ? '#10B981' : '#243356'}`
                      }}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <span
                          className="ipl-team-badge"
                          style={{
                            width: 26,
                            height: 26,
                            fontSize: '0.7rem',
                            background: bid.teamColor,
                            color: bid.teamShort === 'CSK' ? '#0A1128' : '#FFFFFF'
                          }}
                        >
                          {bid.teamShort}
                        </span>
                        <span className="ipl-display fw-bold" style={{ color: '#F8FAFC', fontSize: '0.96rem' }}>
                          {bid.teamName}
                        </span>
                      </div>
                      <span
                        className="ipl-display fw-bold ipl-tabular"
                        style={{ color: idx === 0 ? '#10B981' : '#FFD700', fontSize: '1.05rem' }}
                      >
                        {formatINRShort(bid.amount)}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-center py-4 mb-0" style={{ color: '#6C7FA0', fontSize: '0.85rem' }}>
                    No bids placed yet for this player.
                  </p>
                )}
              </div>
            </div>
          </Col>
        </Row>
      </Container>

      <ActionBar />
    </>
  );
};

export default PlayerDetail;
