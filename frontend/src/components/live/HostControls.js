import React, { useState } from 'react';

const HostControls = ({
  room,
  timer,
  hostToken,
  setHostToken,
  busy,
  onStartNext,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onEndItem,
  onCloseRoom,
  onAddItem
}) => {
  const [name, setName] = useState('');
  const [categoryOrRole, setCategoryOrRole] = useState('Batter');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [basePrice, setBasePrice] = useState('2.00');

  if (!room || room.status === 'COMPLETED') {
    return null;
  }

  const activeItem = room.activeItem;
  const hasUpcoming = room.upcomingItems && room.upcomingItems.length > 0;
  const isTimerRunning = Boolean(timer?.running);
  const isTimerPaused = Boolean(timer?.paused);

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    const ok = await onAddItem({
      name: name.trim(),
      categoryOrRole: categoryOrRole.trim(),
      description: description.trim() || undefined,
      imageUrl: imageUrl.trim() || undefined,
      basePrice: Number(basePrice)
    });
    if (ok) {
      setName('');
      setDescription('');
      setImageUrl('');
    }
  };

  return (
    <div className="ipl-panel p-3 mb-3">
      <div className="d-flex justify-content-between align-items-center mb-2 pb-2" style={{ borderBottom: '1px solid #243356' }}>
        <h5 className="ipl-display fw-bold mb-0" style={{ color: '#FFD700', fontSize: '1.15rem' }}>
          Host Controls
        </h5>
        <span className="badge bg-warning text-dark" style={{ fontSize: '0.62rem' }}>CREATOR / ADMIN</span>
      </div>

      {/* Live Auction & Timer Controls */}
      <div className="d-flex flex-wrap gap-2 mb-3">
        <button
          type="button"
          className="ipl-btn-gold flex-fill"
          disabled={busy || Boolean(activeItem) || !hasUpcoming}
          onClick={onStartNext}
        >
          Next Item
        </button>

        {activeItem && !isTimerRunning && !isTimerPaused && (
          <button type="button" className="ipl-btn-emerald flex-fill" disabled={busy} onClick={onStartTimer}>
            Start Timer (30s)
          </button>
        )}
        {activeItem && isTimerRunning && (
          <button type="button" className="ipl-btn-ghost flex-fill" disabled={busy} onClick={onPauseTimer}>
            Pause Timer
          </button>
        )}
        {activeItem && isTimerPaused && (
          <button type="button" className="ipl-btn-emerald flex-fill" disabled={busy} onClick={onResumeTimer}>
            Resume Timer
          </button>
        )}

        {activeItem && (
          <button type="button" className="ipl-btn-emerald flex-fill" disabled={busy} onClick={onEndItem}>
            {activeItem.leadingParticipantName ? 'End & Sell' : 'End Unsold'}
          </button>
        )}

        <button type="button" className="btn btn-outline-danger btn-sm w-100" disabled={busy} onClick={onCloseRoom}>
          Close Auction Room
        </button>
      </div>

      {/* Add Item Form */}
      <div className="pt-2" style={{ borderTop: '1px solid #243356' }}>
        <span className="ipl-label mb-2 d-block">Add Auction Item</span>
        <form onSubmit={handleAddSubmit} className="d-flex flex-column gap-2">
          <input
            type="text"
            className="form-control ipl-input"
            placeholder="Item / Player name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <div className="d-flex gap-2">
            <input
              type="text"
              className="form-control ipl-input"
              placeholder="Category / Role"
              value={categoryOrRole}
              onChange={(e) => setCategoryOrRole(e.target.value)}
              required
            />
            <input
              type="number"
              step="0.01"
              min="0.01"
              className="form-control ipl-input ipl-tabular"
              style={{ maxWidth: '105px' }}
              placeholder="Base"
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
              required
            />
          </div>
          <input
            type="text"
            className="form-control ipl-input"
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <input
            type="url"
            className="form-control ipl-input"
            placeholder="Image URL https://... (optional)"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
          />
          <input
            type="text"
            className="form-control ipl-input"
            style={{ fontSize: '0.75rem' }}
            placeholder="X-Host-Token (optional verification)"
            value={hostToken}
            onChange={(e) => setHostToken(e.target.value)}
          />
          <button type="submit" className="ipl-btn-ghost w-100" disabled={busy}>
            + Add Item to Queue
          </button>
        </form>
      </div>
    </div>
  );
};

export default HostControls;
