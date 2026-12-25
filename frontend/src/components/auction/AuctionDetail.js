import React, { useContext, useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../../contexts/UserContextProvider';
import { SocketContext } from '../../contexts/SocketContextProvider';

const formatPrice = (value) => `$${(Number(value) || 0).toLocaleString()}`;

const AuctionDetail = () => {
  const { id } = useParams();
  const { user } = useContext(UserContext);
  const { lastEvent, sendBidData } = useContext(SocketContext);

  const [item, setItem] = useState(null);
  const [bids, setBids] = useState([]);
  const [bidAmount, setBidAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadAuction = useCallback(async (signal) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [itemRes, bidsRes] = await Promise.all([
        fetch(`/api/auctions/${encodeURIComponent(id)}`, { signal }),
        fetch(`/api/bids/${encodeURIComponent(id)}`, { signal })
      ]);

      if (!itemRes.ok) {
        throw new Error('Could not load auction details from the backend.');
      }
      const itemText = await itemRes.text();
      const parsedItem = itemText ? JSON.parse(itemText) : null;
      setItem(parsedItem && parsedItem.id ? parsedItem : null);

      if (bidsRes.ok) {
        const bidsData = await bidsRes.json();
        const sorted = Array.isArray(bidsData)
          ? [...bidsData].sort((a, b) => Number(b.bid) - Number(a.bid))
          : [];
        setBids(sorted);
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      setErrorMsg('Unable to load this auction. Make sure the Spring Boot backend is running on http://localhost:9000.');
    } finally {
      if (!signal || !signal.aborted) {
        setLoading(false);
      }
    }
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    loadAuction(controller.signal);
    return () => controller.abort();
  }, [loadAuction]);

  useEffect(() => {
    if (!lastEvent || lastEvent.action !== 'bid' || !lastEvent.payload) return;
    const incoming = lastEvent.payload;
    if (String(incoming.auction_id) === String(id)) {
      setBids((prev) => {
        if (prev.some((b) => b.id && incoming.id && b.id === incoming.id)) return prev;
        return [incoming, ...prev].sort((a, b) => Number(b.bid) - Number(a.bid));
      });
    }
  }, [lastEvent, id]);

  const leadingBid = bids.length > 0 ? bids[0] : null;
  const currentPrice = leadingBid ? Number(leadingBid.bid) : Number(item?.initial_price || 0);
  const isOwner = Boolean(user && item && Number(user.id) === Number(item.owner_id));
  const isExpired = Boolean(item && item.stop_date && Number(item.stop_date) < Date.now());

  const handleBidSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!user) {
      setErrorMsg('Please sign in to place a bid.');
      return;
    }
    if (isOwner) {
      setErrorMsg('You cannot bid on your own auction.');
      return;
    }
    if (isExpired) {
      setErrorMsg('This auction has already ended.');
      return;
    }

    const amount = Math.round(Number(bidAmount));
    if (!bidAmount.trim() || Number.isNaN(amount) || amount <= currentPrice) {
      setErrorMsg(`Bid must be greater than the current price (${formatPrice(currentPrice)}).`);
      return;
    }

    const payload = {
      auction_id: Number(item.id),
      bid: amount,
      bidder_id: Number(user.id),
      created_at: Date.now()
    };

    setSubmitting(true);
    try {
      const response = await fetch('/api/bids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error('Failed to submit bid.');
      }

      const savedBid = await response.json();
      setBids((prev) => {
        if (prev.some((b) => b.id && savedBid.id && b.id === savedBid.id)) return prev;
        return [savedBid, ...prev].sort((a, b) => Number(b.bid) - Number(a.bid));
      });
      sendBidData(savedBid);
      setBidAmount('');
      setSuccessMsg(`Bid of ${formatPrice(savedBid.bid)} placed successfully.`);
    } catch (err) {
      setErrorMsg(err.message || 'Could not place bid. Check backend connection.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Container className="py-5 text-center" style={{ color: '#A3B3CE' }}>
        Loading auction details...
      </Container>
    );
  }

  if (!item) {
    return (
      <Container className="py-5 text-center">
        <div className="ipl-panel p-5">
          <h2 className="ipl-display fw-bold text-white mb-2">Auction Not Found</h2>
          <p style={{ color: '#A3B3CE' }}>
            {errorMsg || 'This auction item could not be found in the database.'}
          </p>
          <div className="d-flex justify-content-center gap-2 mt-3 flex-wrap">
            <Link to="/" className="ipl-btn-gold text-decoration-none">
              Back to Auctions
            </Link>
            <Link to="/demo/ipl" className="ipl-btn-ghost text-decoration-none">
              IPL Demo
            </Link>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container className="my-4 px-3">
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <Link to="/" className="ipl-btn-ghost text-decoration-none">
          ← Back to Auctions
        </Link>
        <span className="ipl-badge-role">{isExpired ? 'Ended' : 'Live Auction'}</span>
      </div>

      <Row className="g-4">
        <Col lg="5">
          <div className="ipl-stage-card p-3 h-100">
            <div className="ipl-stage-img-wrap">
              <img
                src={item.item_image}
                alt={item.item_name}
                className="ipl-stage-img"
                style={{ height: '340px' }}
              />
            </div>
            <div className="mt-3">
              <h1 className="ipl-player-name">{item.item_name}</h1>
              <p className="mt-2 mb-0" style={{ color: '#A3B3CE', lineHeight: 1.55 }}>
                {item.description || 'No description provided.'}
              </p>
              {item.owner && (
                <p className="mt-3 mb-0" style={{ color: '#6C7FA0', fontSize: '0.84rem' }}>
                  Seller: <strong style={{ color: '#F8FAFC' }}>{item.owner.name || item.owner.email}</strong>
                </p>
              )}
            </div>
          </div>
        </Col>

        <Col lg="4">
          <div className="ipl-panel p-4 h-100 d-flex flex-column">
            <span className="ipl-stat-label mb-1">
              {leadingBid ? 'Current Highest Bid' : 'Starting Price'}
            </span>
            <div className="ipl-bid-amount mb-2" style={{ color: '#FFD700' }}>
              {formatPrice(currentPrice)}
            </div>
            <p className="mb-3" style={{ color: '#6C7FA0', fontSize: '0.84rem' }}>
              Initial price: {formatPrice(item.initial_price)} &middot; Ends:{' '}
              {item.stop_date ? new Date(Number(item.stop_date)).toLocaleString() : '—'}
            </p>

            <hr className="ipl-divider my-2" />

            <form onSubmit={handleBidSubmit} className="mt-auto pt-3">
              <label className="ipl-label">Your Bid (must exceed {formatPrice(currentPrice)})</label>
              <input
                type="number"
                className="form-control ipl-input ipl-tabular"
                min={currentPrice + 1}
                placeholder={`Enter at least ${currentPrice + 1}`}
                value={bidAmount}
                onChange={(e) => setBidAmount(e.target.value)}
                disabled={submitting || isOwner || isExpired}
              />
              <button
                type="submit"
                className="ipl-btn-gold w-100 mt-3"
                disabled={submitting || isOwner || isExpired}
              >
                {isExpired
                  ? 'Auction Ended'
                  : isOwner
                    ? 'Cannot Bid on Own Auction'
                    : submitting
                      ? 'Submitting Bid...'
                      : 'Place Bid'}
              </button>
              {!user && (
                <p className="mt-2 mb-0" style={{ color: '#A3B3CE', fontSize: '0.82rem' }}>
                  <Link to="/user-login" style={{ color: '#FFD700' }}>Sign in</Link> to submit a bid.
                </p>
              )}
              {errorMsg && <p className="ipl-alert-error mt-2 mb-0">{errorMsg}</p>}
              {successMsg && (
                <p className="mt-2 mb-0" style={{ color: '#10B981', fontSize: '0.84rem' }}>
                  {successMsg}
                </p>
              )}
            </form>
          </div>
        </Col>

        <Col lg="3">
          <div className="ipl-panel p-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h5 className="ipl-display fw-bold mb-0" style={{ color: '#FFD700', fontSize: '1.3rem' }}>
                Bid History
              </h5>
              <span className="ipl-tabular" style={{ color: '#6C7FA0', fontSize: '0.78rem' }}>
                {bids.length} bids
              </span>
            </div>
            <hr className="ipl-divider my-2" />

            <div className="d-flex flex-column gap-2 mt-3" style={{ maxHeight: '380px', overflowY: 'auto' }}>
              {bids.length > 0 ? (
                bids.map((b, idx) => (
                  <div
                    key={b.id || `${b.bidder_id}-${b.created_at}-${idx}`}
                    className="p-2 px-3 rounded d-flex justify-content-between align-items-center"
                    style={{
                      background: idx === 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(6, 11, 26, 0.65)',
                      border: `1px solid ${idx === 0 ? '#10B981' : '#243356'}`
                    }}
                  >
                    <div>
                      <div className="fw-semibold" style={{ color: '#F8FAFC', fontSize: '0.88rem' }}>
                        {b.bidder?.name || `Bidder #${b.bidder_id}`}
                      </div>
                      <div style={{ color: '#6C7FA0', fontSize: '0.72rem' }}>
                        {b.created_at ? new Date(Number(b.created_at)).toLocaleTimeString() : ''}
                      </div>
                    </div>
                    <span
                      className="ipl-display fw-bold ipl-tabular"
                      style={{ color: idx === 0 ? '#10B981' : '#FFD700', fontSize: '1.1rem' }}
                    >
                      {formatPrice(b.bid)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-center py-4 mb-0" style={{ color: '#6C7FA0', fontSize: '0.85rem' }}>
                  No bids placed yet.
                </p>
              )}
            </div>
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default AuctionDetail;
