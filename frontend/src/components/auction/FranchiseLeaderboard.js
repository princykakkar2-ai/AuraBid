import React, { useContext } from 'react';
import { AuctionContext } from '../../contexts/AuctionContextProvider';
import {
  STARTING_PURSE_LAKHS,
  MAX_SQUAD_SIZE,
  MAX_OVERSEAS_SLOTS,
  formatINRShort
} from '../../data/iplData';

const FranchiseLeaderboard = () => {
  const {
    teams,
    activeTeamId,
    setActiveTeamId,
    currentLeadingBid
  } = useContext(AuctionContext);

  const sortedTeams = [...teams].sort((a, b) => b.purse - a.purse);

  return (
    <div className="ipl-panel p-3 h-100 d-flex flex-column">
      <div className="d-flex justify-content-between align-items-center mb-2 pb-2" style={{ borderBottom: '1px solid #243356' }}>
        <div>
          <h5 className="ipl-display fw-bold mb-0" style={{ color: '#FFD700', fontSize: '1.25rem' }}>
            Franchise Purse Board
          </h5>
          <span style={{ color: '#6C7FA0', fontSize: '0.72rem' }}>
            Click a franchise to bid as that team
          </span>
        </div>
        <span className="ipl-display" style={{ color: '#A3B3CE', fontSize: '0.78rem', fontWeight: 700 }}>
          ₹100 Cr Cap
        </span>
      </div>

      <div className="d-flex flex-column gap-2 flex-grow-1">
        {sortedTeams.map((team) => {
          const isActive = team.id === activeTeamId;
          const isLeading = currentLeadingBid && currentLeadingBid.teamId === team.id;
          const pursePct = Math.max(0, Math.min(100, (team.purse / STARTING_PURSE_LAKHS) * 100));
          const overseasLeft = MAX_OVERSEAS_SLOTS - team.overseasCount;

          return (
            <div
              key={team.id}
              onClick={() => setActiveTeamId(team.id)}
              className={`ipl-leader-row ${isActive ? 'is-active' : ''} ${isLeading ? 'is-leading' : ''}`}
            >
              <div className="d-flex justify-content-between align-items-center gap-2">
                <div className="d-flex align-items-center gap-2">
                  <span
                    className="ipl-team-badge"
                    style={{
                      width: 34,
                      height: 34,
                      fontSize: '0.88rem',
                      background: team.primaryColor,
                      color: team.textColor,
                      border: `1.5px solid ${team.secondaryColor}`
                    }}
                  >
                    {team.shortName}
                  </span>
                  <div>
                    <div className="d-flex align-items-center gap-2">
                      <span className="ipl-display fw-bold" style={{ color: '#F8FAFC', fontSize: '1.05rem', lineHeight: 1 }}>
                        {team.name}
                      </span>
                      {isLeading && (
                        <span
                          className="ipl-display px-1 rounded"
                          style={{
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            background: '#10B981',
                            color: '#0A1128'
                          }}
                        >
                          LEADING
                        </span>
                      )}
                      {isActive && !isLeading && (
                        <span
                          className="ipl-display px-1 rounded"
                          style={{
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            background: 'rgba(255, 215, 0, 0.2)',
                            color: '#FFD700',
                            border: '1px solid rgba(255, 215, 0, 0.5)'
                          }}
                        >
                          BIDDER
                        </span>
                      )}
                    </div>
                    <div className="ipl-tabular" style={{ color: '#94A3B8', fontSize: '0.73rem', marginTop: '0.18rem' }}>
                      Squad <strong style={{ color: '#F8FAFC' }}>{team.squad.length}/{MAX_SQUAD_SIZE}</strong>
                      {' · '}
                      OS Left <strong style={{ color: overseasLeft === 0 ? '#EF4444' : '#FDBA74' }}>{overseasLeft}</strong>
                    </div>
                  </div>
                </div>

                <div className="text-end">
                  <div className="ipl-display fw-bold ipl-tabular" style={{ color: '#FFD700', fontSize: '1.2rem', lineHeight: 1 }}>
                    {formatINRShort(team.purse)}
                  </div>
                  <span style={{ color: '#6C7FA0', fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    Remaining
                  </span>
                </div>
              </div>

              <div className="ipl-progress">
                <div
                  className="ipl-progress-bar"
                  style={{
                    width: `${pursePct}%`,
                    background: pursePct < 15
                      ? '#EF4444'
                      : `linear-gradient(90deg, ${team.primaryColor}, #FFD700)`
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default FranchiseLeaderboard;
