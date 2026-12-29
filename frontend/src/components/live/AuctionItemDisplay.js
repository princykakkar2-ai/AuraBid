import React from 'react';
import { Row, Col } from 'reactstrap';

const formatMoney = (value) =>
  (Number(value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const FALLBACK_ART =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="520" height="360" viewBox="0 0 520 360">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#1E3A8A"/>' +
      '</linearGradient></defs>' +
      '<rect width="520" height="360" fill="url(#g)"/>' +
      '<text x="260" y="182" fill="#FFD700" font-family="Arial, sans-serif" font-size="28" font-weight="bold" text-anchor="middle">LIVE ITEM</text>' +
      '<text x="260" y="216" fill="#94A3B8" font-family="Arial, sans-serif" font-size="14" text-anchor="middle">Aurabid Stage</text>' +
    '</svg>'
  );

const AuctionItemDisplay = ({ item, children }) => {
  if (!item) return null;

  const displayPrice = item.currentBid != null ? item.currentBid : item.basePrice;

  return (
    <Row className="g-4 align-items-center">
      <Col md="5">
        <div className="ipl-stage-img-wrap">
          <img
            src={item.imageUrl || FALLBACK_ART}
            alt={item.name}
            className="ipl-stage-img"
            style={{ maxHeight: '280px', objectFit: 'cover' }}
            onError={(e) => { e.currentTarget.src = FALLBACK_ART; }}
          />
        </div>
      </Col>

      <Col md="7">
        <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
          <span className="ipl-badge-role">{item.categoryOrRole}</span>
          <span className="ipl-display px-2 py-0 rounded" style={{ fontSize: '0.78rem', background: 'rgba(6,11,26,0.75)', border: '1px solid #243356', color: '#A3B3CE' }}>
            Base {formatMoney(item.basePrice)}
          </span>
          <span className="badge bg-success">{item.status}</span>
        </div>

        <h2 className="ipl-player-name mt-1 mb-2">{item.name}</h2>
        <p className="mb-3" style={{ color: '#A3B3CE', fontSize: '0.9rem', lineHeight: 1.45 }}>
          {item.description || 'Competing live on the Aurabid auction stage.'}
        </p>

        <div
          className="p-3 rounded-3 d-flex justify-content-between align-items-center flex-wrap gap-3"
          style={{
            background: 'rgba(6, 11, 26, 0.85)',
            border: '1px solid rgba(255, 215, 0, 0.38)'
          }}
        >
          <div>
            <span className="ipl-stat-label mb-1">
              {item.currentBid != null ? 'Current Highest Bid' : 'Opening Base Price'}
            </span>
            <div className="ipl-bid-amount" style={{ color: '#FFD700' }}>
              {formatMoney(displayPrice)}
            </div>
            <div className="mt-1 small" style={{ color: item.leadingParticipantName ? '#10B981' : '#94A3B8' }}>
              {item.leadingParticipantName
                ? <>Leading Bidder: <strong>{item.leadingParticipantName}</strong></>
                : 'Awaiting opening bid'}
            </div>
          </div>

          {children}
        </div>
      </Col>
    </Row>
  );
};

export default AuctionItemDisplay;
