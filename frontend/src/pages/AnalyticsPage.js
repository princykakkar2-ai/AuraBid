import React, { useContext, useEffect, useState } from 'react';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../contexts/UserContextProvider';

const BarChart = ({ title, items, labelKey, valueKey, color = '#FFD700' }) => {
  const max = Math.max(1, ...items.map((i) => Number(i[valueKey]) || 0));
  return (
    <div className="ipl-panel p-3 h-100">
      <h5 className="ipl-display fw-bold mb-3" style={{ color: '#FFD700', fontSize: '1.1rem' }}>{title}</h5>
      {items.length === 0 ? (
        <p className="small text-secondary mb-0">No data recorded yet.</p>
      ) : (
        <div className="d-flex flex-column gap-2">
          {items.map((item, idx) => {
            const val = Number(item[valueKey]) || 0;
            const pct = Math.max(2, (val / max) * 100);
            return (
              <div key={idx}>
                <div className="d-flex justify-content-between small mb-1">
                  <span className="text-white">{item[labelKey]}</span>
                  <span style={{ color }}>{val.toLocaleString()}</span>
                </div>
                <div style={{ height: 10, borderRadius: 6, background: '#1E293B', overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 6 }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const AnalyticsPage = () => {
  const { authFetch } = useContext(UserContext);
  const [analytics, setAnalytics] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    authFetch('/api/analytics')
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.message || 'Unable to load analytics');
        setAnalytics(body);
      })
      .catch((e) => setErr(e.message));
  }, [authFetch]);

  if (err) return <Container className="my-4"><div className="alert alert-danger">{err}</div></Container>;
  if (!analytics) return <Container className="my-5 text-center"><div className="spinner-border text-warning" /></Container>;

  const soldVsUnsold = [
    { label: 'Sold', value: analytics.totalItemsSold },
    { label: 'Unsold', value: analytics.totalUnsoldItems }
  ];

  return (
    <Container fluid="xl" className="my-4 px-3 px-md-4">
      <div className="mb-4 pb-2" style={{ borderBottom: '1px solid #243356' }}>
        <span className="ipl-badge-role mb-1">{analytics.scope} ANALYTICS</span>
        <h1 className="ipl-player-name" style={{ fontSize: '2.1rem' }}>Auction Analytics</h1>
      </div>

      <Row className="g-3 mb-4">
        {[
          { label: 'Total Auctions', value: analytics.totalAuctionsCreated, color: '#F8FAFC' },
          { label: 'Completed', value: analytics.totalCompletedAuctions, color: '#38BDF8' },
          { label: 'Items Sold', value: analytics.totalItemsSold, color: '#10B981' },
          { label: 'Unsold Items', value: analytics.totalUnsoldItems, color: '#F97316' },
          { label: 'Gross Transaction Value', value: Number(analytics.totalTransactionValue).toLocaleString(), color: '#FFD700' },
          { label: 'Average Sale Price', value: Number(analytics.averageSellingPrice).toLocaleString(), color: '#A78BFA' }
        ].map((k) => (
          <Col md="4" lg="2" xs="6" key={k.label}>
            <div className="ipl-panel p-3 text-center h-100">
              <span className="ipl-stat-label">{k.label}</span>
              <div className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.6rem', color: k.color }}>{k.value}</div>
            </div>
          </Col>
        ))}
      </Row>

      <Row className="g-3">
        <Col md="6">
          <BarChart title="Sales Value by Category" items={analytics.categoryStats || []} labelKey="category" valueKey="salesValue" color="#FFD700" />
        </Col>
        <Col md="6">
          <BarChart title="Sold vs Unsold Items" items={soldVsUnsold} labelKey="label" valueKey="value" color="#10B981" />
        </Col>
        <Col md="6">
          <BarChart title="Auctions Over Time" items={analytics.auctionsOverTime || []} labelKey="date" valueKey="count" color="#38BDF8" />
        </Col>
        <Col md="6">
          <BarChart title="Bidding Activity Over Time" items={analytics.biddingActivityOverTime || []} labelKey="date" valueKey="count" color="#A78BFA" />
        </Col>
        <Col xs="12">
          <BarChart title="Most Active Rooms (by Bids)" items={analytics.mostActiveRooms || []} labelKey="title" valueKey="bidCount" color="#F97316" />
        </Col>
      </Row>
    </Container>
  );
};

export default AnalyticsPage;
