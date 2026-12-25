import React, { useContext } from 'react';
import { Container } from 'reactstrap';
import { AuctionContext } from '../../contexts/AuctionContextProvider';
import {
  QUICK_BID_INCREMENTS,
  MAX_SQUAD_SIZE,
  MAX_OVERSEAS_SLOTS,
  formatINRShort
} from '../../data/iplData';

const ActionBar = () => {
  const {
    teams,
    activeTeam,
    activeTeamId,
    setActiveTeamId,
    currentPlayer,
    currentLeadingBid,
    canTeamBid,
    placeQuickBid
  } = useContext(AuctionContext);

  if (!currentPlayer || !activeTeam) return null;

  const hasBids = Boolean(currentLeadingBid);
  const baseBidCheck = canTeamBid(activeTeam, currentPlayer.basePrice, currentPlayer);
  const overseasLeft = MAX_OVERSEAS_SLOTS - activeTeam.overseasCount;

  // Find a concise status hint if any increment is disabled
  const primaryCheck = hasBids
    ? canTeamBid(activeTeam, currentLeadingBid.amount + QUICK_BID_INCREMENTS[0].value, currentPlayer)
    : baseBidCheck;

  return (
    <div className="ipl-action-bar">
      <Container className="px-3">
        <div className="d-flex flex-column flex-xl-row justify-content-between align-items-xl-center gap-2">
          {/* Active Franchise Selector */}
          <div className="d-flex align-items-center flex-wrap gap-2">
            <span className="ipl-stat-label mb-0 me-1" style={{ color: '#FFD700' }}>
              Bidding As
            </span>
            {teams.map((team) => (
              <button
                key={team.id}
                type="button"
                onClick={() => setActiveTeamId(team.id)}
                className={`ipl-team-chip ${team.id === activeTeamId ? 'is-selected' : ''}`}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: team.primaryColor,
                    border: `1px solid ${team.secondaryColor}`
                  }}
                />
                {team.shortName}
              </button>
            ))}
            <span className="ipl-tabular ms-xl-2" style={{ color: '#A3B3CE', fontSize: '0.76rem' }}>
              Purse <strong style={{ color: '#FFD700' }}>{formatINRShort(activeTeam.purse)}</strong>
              {' · '}
              Squad <strong style={{ color: '#F8FAFC' }}>{activeTeam.squad.length}/{MAX_SQUAD_SIZE}</strong>
              {' · '}
              OS Left <strong style={{ color: overseasLeft === 0 ? '#EF4444' : '#FDBA74' }}>{overseasLeft}</strong>
            </span>
          </div>

          {/* Quick-Bid Increment Controls */}
          <div className="d-flex align-items-center flex-wrap gap-2">
            {!primaryCheck.allowed && (
              <span
                className="ipl-display px-2 py-1 rounded"
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  color: '#FCA5A5',
                  background: 'rgba(239, 68, 68, 0.16)',
                  border: '1px solid rgba(239, 68, 68, 0.45)'
                }}
              >
                {primaryCheck.reason}
              </span>
            )}

            {!hasBids && (
              <button
                type="button"
                className="ipl-bid-btn"
                disabled={!baseBidCheck.allowed}
                title={baseBidCheck.reason || `Open bidding at ${formatINRShort(currentPlayer.basePrice)}`}
                onClick={() => placeQuickBid(0)}
              >
                <span className="ipl-bid-btn-inc">OPEN BID</span>
                <span className="ipl-bid-btn-total">{formatINRShort(currentPlayer.basePrice)}</span>
              </button>
            )}

            {QUICK_BID_INCREMENTS.map((inc) => {
              const nextTotal = hasBids
                ? currentLeadingBid.amount + inc.value
                : currentPlayer.basePrice + inc.value;
              const check = canTeamBid(activeTeam, nextTotal, currentPlayer);
              return (
                <button
                  key={inc.label}
                  type="button"
                  className="ipl-bid-btn"
                  disabled={!check.allowed}
                  title={check.reason || `Bid ${formatINRShort(nextTotal)} as ${activeTeam.name}`}
                  onClick={() => placeQuickBid(inc.value)}
                >
                  <span className="ipl-bid-btn-inc">{inc.label}</span>
                  <span className="ipl-bid-btn-total">{formatINRShort(nextTotal)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </Container>
    </div>
  );
};

export default ActionBar;
