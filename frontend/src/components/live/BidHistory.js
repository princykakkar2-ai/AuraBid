import React from 'react';

const formatMoney = (value) =>
  (Number(value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const BidHistory = ({ bids = [] }) => {
  return (
    <div className="ipl-panel p-3">
      <div className="d-flex justify-content-between align-items-center mb-2 pb-2" style={{ borderBottom: '1px solid #243356' }}>
        <h5 className="ipl-display fw-bold mb-0" style={{ color: '#FFD700', fontSize: '1.15rem' }}>
          Bid History
        </h5>
        <span className="small" style={{ color: '#6C7FA0' }}>{bids.length} recorded</span>
      </div>

      <div className="d-flex flex-column gap-2" style={{ maxHeight: '280px', overflowY: 'auto' }}>
        {bids.length > 0 ? (
          bids.map((b, idx) => (
            <div
              key={b.id}
              className="p-2 px-3 rounded d-flex justify-content-between align-items-center"
              style={{
                background: idx === 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(6, 11, 26, 0.65)',
                border: `1px solid ${idx === 0 ? '#10B981' : '#243356'}`
              }}
            >
              <div>
                <div className="fw-semibold text-white" style={{ fontSize: '0.86rem' }}>
                  {b.participantName}
                </div>
                <div style={{ color: '#6C7FA0', fontSize: '0.72rem' }}>
                  {b.itemName} · {b.placedAt ? new Date(b.placedAt).toLocaleTimeString() : ''}
                </div>
              </div>
              <span
                className="ipl-display fw-bold ipl-tabular"
                style={{ color: idx === 0 ? '#10B981' : '#FFD700', fontSize: '1.08rem' }}
              >
                {formatMoney(b.bidAmount)}
              </span>
            </div>
          ))
        ) : (
          <p className="mb-0 text-center py-3 small" style={{ color: '#6C7FA0' }}>
            No bids recorded yet.
          </p>
        )}
      </div>
    </div>
  );
};

export default BidHistory;
