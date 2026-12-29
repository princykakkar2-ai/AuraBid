import React, { useState } from 'react';
import { Link } from 'react-router-dom';

const formatMoney = (value) =>
  (Number(value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const BidPanel = ({
  item,
  myParticipant,
  timer,
  isAuthenticated,
  isCompleted,
  busy,
  onPlaceBid
}) => {
  const [customBid, setCustomBid] = useState('');

  if (isCompleted) {
    return (
      <div className="p-3 rounded mt-3 small text-center" style={{ background: 'rgba(6,11,26,0.65)', color: '#94A3B8' }}>
        This auction room is closed. Bidding is disabled.
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="p-3 rounded mt-3 small text-center" style={{ background: 'rgba(6,11,26,0.65)', color: '#A3B3CE' }}>
        <Link to="/login" style={{ color: '#FFD700', fontWeight: 600 }}>Sign in</Link> and join this room to place live bids.
      </div>
    );
  }

  if (!myParticipant) {
    return (
      <div className="p-3 rounded mt-3 small text-center" style={{ background: 'rgba(6,11,26,0.65)', color: '#A3B3CE' }}>
        Join this room from the Participants panel on the right to start bidding.
      </div>
    );
  }

  const isLeading = item.leadingParticipantId === myParticipant.id;
  const isPaused = Boolean(timer?.paused);
  const isExpired = Boolean(timer?.running === false && timer?.secondsRemaining === 0);
  const minBid = item.currentBid != null ? Number(item.currentBid) + 1 : Number(item.basePrice);
  const blockedReason = isPaused
    ? 'Timer is paused by host'
    : isExpired
      ? 'Timer expired — finalizing item'
      : isLeading
        ? 'You are already the highest bidder'
        : null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!customBid) return;
    onPlaceBid(Number(customBid));
    setCustomBid('');
  };

  return (
    <div className="p-3 rounded-3 mt-3" style={{ background: 'rgba(17, 24, 39, 0.78)', border: '1px solid #243356' }}>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
        <span className="small" style={{ color: '#A3B3CE' }}>
          Bidding as <strong style={{ color: '#FFD700' }}>{myParticipant.name}</strong> · Remaining Budget:{' '}
          <strong className="text-white">{formatMoney(myParticipant.remainingBudget)}</strong>
        </span>
        {blockedReason && (
          <span className="badge bg-warning text-dark">{blockedReason}</span>
        )}
      </div>

      <div className="d-flex flex-wrap gap-2 mb-2">
        {[0, 1, 5, 10].map((inc) => {
          const target = item.currentBid != null
            ? Number(item.currentBid) + (inc === 0 ? 0.5 : inc)
            : Number(item.basePrice) + inc;
          const overBudget = Number(myParticipant.remainingBudget) < target;
          const label = inc === 0
            ? (item.currentBid != null ? '+0.50' : 'Open Base')
            : `+${inc}`;
          return (
            <button
              key={inc}
              type="button"
              className="ipl-btn-ghost"
              disabled={busy || Boolean(blockedReason) || overBudget}
              title={overBudget ? 'Exceeds your remaining budget' : `Bid ${formatMoney(target)}`}
              onClick={() => onPlaceBid(target)}
            >
              {label} ({formatMoney(target)})
            </button>
          );
        })}
      </div>

      <form className="d-flex gap-2" onSubmit={handleSubmit}>
        <input
          type="number"
          step="0.01"
          min="0.01"
          className="form-control ipl-input ipl-tabular"
          placeholder={`Custom bid (min ${formatMoney(minBid)})`}
          value={customBid}
          onChange={(e) => setCustomBid(e.target.value)}
          disabled={busy || Boolean(blockedReason)}
          required
        />
        <button type="submit" className="ipl-btn-gold px-4" disabled={busy || Boolean(blockedReason)}>
          {busy ? 'Sending...' : 'Place Bid'}
        </button>
      </form>
    </div>
  );
};

export default BidPanel;
