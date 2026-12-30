import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';

const RankingCard = ({ title, entries, metricLabel, showValue }) => (
  <div className="ipl-panel p-3 h-100">
    <h5 className="ipl-display fw-bold mb-3 pb-2" style={{ color: '#FFD700', borderBottom: '1px solid #243356' }}>{title}</h5>
    {entries.length === 0 ? (
      <p className="small text-secondary mb-0">No rankings yet for this period.</p>
    ) : (
      <div className="d-flex flex-column gap-2">
        {entries.map((e, i) => (
          <div key={i} className="p-2 px-3 rounded d-flex justify-content-between align-items-center" style={{ background: 'rgba(6, 11, 26, 0.65)', border: '1px solid #243356' }}>
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-warning text-dark">#{i + 1}</span>
              {e.isPublicProfile && e.userId ? (
                <Link to={`/users/${e.userId}`} className="text-white text-decoration-none fw-semibold">
                  {e.displayName}
                </Link>
              ) : (
                <span className="text-secondary">{e.displayName}</span>
              )}
            </div>
            <div className="text-end">
              <strong style={{ color: '#FFD700' }}>
                {showValue ? Number(e.totalWinningBidValue).toLocaleString() : e.count}
              </strong>
              <div style={{ color: '#6C7FA0', fontSize: '0.68rem' }}>{metricLabel}</div>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

const LeaderboardPage = () => {
  const [period, setPeriod] = useState('all');
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch(`/api/leaderboard?period=${period}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(setData)
      .catch(() => {});
  }, [period]);

  return (
    <Container fluid="xl" className="my-4 px-3 px-md-4">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4 pb-2" style={{ borderBottom: '1px solid #243356' }}>
        <div>
          <span className="ipl-badge-role mb-1">Rankings</span>
          <h1 className="ipl-player-name" style={{ fontSize: '2.1rem' }}>Auction Leaderboard</h1>
          <p className="small mb-0" style={{ color: '#94A3B8' }}>
            {data?.disclaimer || 'Total Winning Bid Value represents gross purchase amounts, not profit or earnings.'}
          </p>
        </div>
        <div className="d-flex gap-2">
          {['weekly', 'monthly', 'all'].map((p) => (
            <button
              key={p}
              type="button"
              className={`ipl-filter-chip ${period === p ? 'is-active' : ''}`}
              onClick={() => setPeriod(p)}
            >
              {p.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {!data ? (
        <div className="ipl-panel p-5 text-center"><div className="spinner-border text-warning" /></div>
      ) : (
        <Row className="g-3">
          <Col md="6"><RankingCard title="Most Items Won" entries={data.mostItemsWon || []} metricLabel="items won" showValue={false} /></Col>
          <Col md="6"><RankingCard title="Highest Total Winning Bid Value" entries={data.highestWinningBidValue || []} metricLabel="gross bid value" showValue /></Col>
          <Col md="6"><RankingCard title="Most Active Participants" entries={data.mostActiveParticipants || []} metricLabel="bids placed" showValue={false} /></Col>
          <Col md="6"><RankingCard title="Most Successful Hosts" entries={data.mostSuccessfulHosts || []} metricLabel="gross sold value" showValue /></Col>
        </Row>
      )}
    </Container>
  );
};

export default LeaderboardPage;
