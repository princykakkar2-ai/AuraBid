import React, { useState, useEffect, useCallback, useContext } from 'react';
import { Link } from 'react-router-dom';
import { Container, Row, Col, Card, CardImg, CardBody } from 'reactstrap';
import { SocketContext } from '../contexts/SocketContextProvider';

const formatPrice = (value) => {
  const num = Number(value) || 0;
  return `$${num.toLocaleString()}`;
};

const formatDate = (timestamp) => {
  if (!timestamp) return '—';
  const date = new Date(Number(timestamp));
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
};

const FALLBACK_IMAGE =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360">' +
      '<rect width="600" height="360" fill="#121B33"/>' +
      '<text x="300" y="188" fill="#6C7FA0" font-family="Arial, sans-serif" font-size="24" text-anchor="middle">No Image</text>' +
    '</svg>'
  );

const Home = ({ searchQuery = '' }) => {
  const { lastEvent } = useContext(SocketContext);
  const [auctions, setAuctions] = useState([]);
  const [highestBids, setHighestBids] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAuctions = useCallback(async (query, signal) => {
    setLoading(true);
    setError('');
    const trimmed = (query || '').trim();
    const url = trimmed
      ? `/api/auctions/search/${encodeURIComponent(trimmed)}`
      : '/api/auctions';

    try {
      const [auctionRes, bidsRes] = await Promise.all([
        fetch(url, { signal }),
        fetch('/api/bids', { signal }).catch(() => null)
      ]);

      if (!auctionRes.ok) {
        throw new Error(`Backend responded with HTTP ${auctionRes.status}`);
      }

      const auctionData = await auctionRes.json();
      setAuctions(Array.isArray(auctionData) ? auctionData : []);

      if (bidsRes && bidsRes.ok) {
        const bidsData = await bidsRes.json();
        const bidMap = {};
        if (Array.isArray(bidsData)) {
          bidsData.forEach((b) => {
            const key = b.auction_id;
            if (!bidMap[key] || Number(b.bid) > Number(bidMap[key].bid)) {
              bidMap[key] = b;
            }
          });
        }
        setHighestBids(bidMap);
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      setAuctions([]);
      setError('Unable to reach the Aurabid backend API (http://localhost:9000). Start the Spring Boot server and PostgreSQL database, or try the local IPL Demo.');
    } finally {
      if (!signal || !signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      loadAuctions(searchQuery, controller.signal);
    }, searchQuery.trim() ? 250 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, loadAuctions]);

  useEffect(() => {
    if (!lastEvent || !lastEvent.payload) return;
    if (lastEvent.action === 'auction') {
      const created = lastEvent.payload;
      setAuctions((prev) => {
        if (prev.some((a) => a.id === created.id)) return prev;
        return [created, ...prev];
      });
    } else if (lastEvent.action === 'bid') {
      const newBid = lastEvent.payload;
      setHighestBids((prev) => {
        const current = prev[newBid.auction_id];
        if (!current || Number(newBid.bid) > Number(current.bid)) {
          return { ...prev, [newBid.auction_id]: newBid };
        }
        return prev;
      });
    }
  }, [lastEvent]);

  return (
    <Container fluid="xl" className="px-3 px-md-4 my-4">
      <div
        className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4 pb-3"
        style={{ borderBottom: '1px solid #243356' }}
      >
        <div>
          <span className="ipl-badge-role mb-1">Live Marketplace</span>
          <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>
            Active Auctions
          </h1>
          <p className="mb-0 mt-1" style={{ color: '#A3B3CE', fontSize: '0.9rem' }}>
            Real-time backend-backed auctions powered by Spring Boot, WebSocket, and PostgreSQL.
          </p>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <Link to="/newauction" className="ipl-btn-gold text-decoration-none">
            + Create Auction
          </Link>
          <Link to="/demo/ipl" className="ipl-btn-ghost text-decoration-none">
            IPL Demo →
          </Link>
        </div>
      </div>

      {loading && (
        <div className="ipl-panel p-5 text-center" style={{ color: '#A3B3CE' }}>
          Loading live auctions...
        </div>
      )}

      {!loading && error && (
        <div className="ipl-panel p-4 p-md-5 text-center">
          <h4 className="ipl-display fw-bold mb-2" style={{ color: '#FFD700', fontSize: '1.5rem' }}>
            Backend API Offline
          </h4>
          <p className="mx-auto mb-4" style={{ color: '#A3B3CE', maxWidth: '580px', fontSize: '0.92rem' }}>
            {error}
          </p>
          <div className="d-flex justify-content-center flex-wrap gap-2">
            <button type="button" className="ipl-btn-ghost" onClick={() => loadAuctions(searchQuery)}>
              Retry Connection
            </button>
            <Link to="/demo/ipl" className="ipl-btn-gold text-decoration-none">
              Open IPL Demo
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && auctions.length === 0 && (
        <div className="ipl-panel p-5 text-center">
          <h4 className="ipl-display fw-bold mb-2" style={{ color: '#F8FAFC', fontSize: '1.5rem' }}>
            {searchQuery.trim() ? 'No auctions matched your search' : 'No auctions listed yet'}
          </h4>
          <p className="mb-4" style={{ color: '#A3B3CE', fontSize: '0.92rem' }}>
            {searchQuery.trim()
              ? 'Try clearing the search query to browse all available items.'
              : 'Be the first to list an auction item, or explore the local IPL simulator.'}
          </p>
          <div className="d-flex justify-content-center flex-wrap gap-2">
            <Link to="/newauction" className="ipl-btn-gold text-decoration-none">
              Create Auction
            </Link>
            <Link to="/demo/ipl" className="ipl-btn-ghost text-decoration-none">
              IPL Demo
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && auctions.length > 0 && (
        <Row className="g-3">
          {auctions.map((item) => {
            const topBid = highestBids[item.id];
            const currentPrice = topBid ? topBid.bid : item.initial_price;
            const isExpired = item.stop_date && Number(item.stop_date) < Date.now();

            return (
              <Col xl="3" lg="4" md="6" sm="12" key={item.id}>
                <Link to={`/${item.id}`} className="text-decoration-none">
                  <Card className="ipl-player-card h-100">
                    <div className="position-relative">
                      <CardImg
                        top
                        className="ipl-player-card-img"
                        src={item.item_image || FALLBACK_IMAGE}
                        alt={item.item_name}
                        onError={(e) => { e.currentTarget.src = FALLBACK_IMAGE; }}
                      />
                      <span
                        className="position-absolute ipl-display px-2 py-0 rounded fw-bold"
                        style={{
                          bottom: '0.5rem',
                          left: '0.5rem',
                          fontSize: '0.72rem',
                          letterSpacing: '0.08em',
                          background: isExpired ? '#475569' : '#10B981',
                          color: '#0A1128'
                        }}
                      >
                        {isExpired ? 'ENDED' : 'ACTIVE'}
                      </span>
                    </div>

                    <CardBody className="p-3 d-flex flex-column justify-content-between">
                      <div>
                        <h5 className="ipl-display fw-bold mb-1" style={{ color: '#F8FAFC', fontSize: '1.3rem' }}>
                          {item.item_name}
                        </h5>
                        <p
                          className="mb-3"
                          style={{
                            color: '#94A3B8',
                            fontSize: '0.84rem',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden'
                          }}
                        >
                          {item.description || 'No description provided.'}
                        </p>
                      </div>

                      <div>
                        <div className="d-flex justify-content-between align-items-end">
                          <div>
                            <span className="ipl-stat-label" style={{ fontSize: '0.62rem' }}>
                              {topBid ? 'Leading Bid' : 'Starting Price'}
                            </span>
                            <span className="ipl-display fw-bold ipl-tabular" style={{ fontSize: '1.3rem', color: '#FFD700', lineHeight: 1 }}>
                              {formatPrice(currentPrice)}
                            </span>
                          </div>
                          <span style={{ color: '#6C7FA0', fontSize: '0.74rem' }}>
                            Ends {formatDate(item.stop_date)}
                          </span>
                        </div>
                      </div>
                    </CardBody>
                  </Card>
                </Link>
              </Col>
            );
          })}
        </Row>
      )}
    </Container>
  );
};

export default Home;
