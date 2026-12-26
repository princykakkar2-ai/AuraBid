import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { SocketContext } from '../../contexts/SocketContextProvider';

const formatMoney = (value) => {
  const num = Number(value) || 0;
  return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const readStored = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const saveRoomVisit = (roomCode, title, role) => {
  try {
    const existing = readStored('aurabid_my_rooms', []);
    const filtered = Array.isArray(existing)
      ? existing.filter((r) => r.roomCode !== roomCode)
      : [];
    filtered.unshift({ roomCode, title, role, updatedAt: Date.now() });
    localStorage.setItem('aurabid_my_rooms', JSON.stringify(filtered.slice(0, 20)));
  } catch {
    // Ignore storage errors
  }
};

const AuctionDetail = () => {
  const { roomCode: paramRoomCode, id } = useParams();
  const roomCode = decodeURIComponent(paramRoomCode || id || '').trim().toUpperCase();
  const { isConnected, subscribeRoom } = useContext(SocketContext);

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Join / active participant state
  const [participantName, setParticipantName] = useState('');
  const [activeParticipantId, setActiveParticipantId] = useState(() => {
    try {
      const saved = localStorage.getItem(`aurabid_participant_${roomCode}`);
      return saved ? Number(saved) : null;
    } catch {
      return null;
    }
  });

  // Host controls state
  const [hostToken, setHostToken] = useState(() => {
    try {
      return localStorage.getItem(`aurabid_host_${roomCode}`) || '';
    } catch {
      return '';
    }
  });
  const [newItemName, setNewItemName] = useState('');
  const [newItemRole, setNewItemRole] = useState('Batter');
  const [newItemBasePrice, setNewItemBasePrice] = useState('2.00');

  // Bidding / feedback state
  const [bidAmount, setBidAmount] = useState('');
  const [activeTab, setActiveTab] = useState('UPCOMING');
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const fetchRoomState = useCallback(async (signal) => {
    if (!roomCode) return;
    setLoading(true);
    setLoadError('');
    try {
      const response = await fetch(`/api/auctions/${encodeURIComponent(roomCode)}`, { signal });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || `Room '${roomCode}' not found`);
      }
      setRoom(data);
      saveRoomVisit(data.roomCode, data.title, hostToken ? 'HOST' : 'PARTICIPANT');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      setRoom(null);
      setLoadError(err.message || 'Could not load room state.');
    } finally {
      if (!signal || !signal.aborted) {
        setLoading(false);
      }
    }
  }, [roomCode, hostToken]);

  useEffect(() => {
    const controller = new AbortController();
    fetchRoomState(controller.signal);
    return () => controller.abort();
  }, [fetchRoomState]);

  useEffect(() => {
    if (!roomCode) return undefined;
    return subscribeRoom(roomCode, (event) => {
      if (!event || !event.type) return;
      if (event.message) {
        setActionNotice(event.message);
      }
      setRoom((prev) => {
        if (!prev) return prev;
        switch (event.type) {
          case 'PARTICIPANT_JOINED':
            if (!event.participant || prev.participants.some((p) => p.id === event.participant.id)) {
              return prev;
            }
            return { ...prev, participants: [...prev.participants, event.participant] };
          case 'ITEM_ADDED':
            if (!event.item || prev.upcomingItems.some((i) => i.id === event.item.id)) {
              return prev;
            }
            return { ...prev, upcomingItems: [...prev.upcomingItems, event.item] };
          case 'ITEM_LIVE':
            return {
              ...prev,
              activeItem: event.item,
              upcomingItems: prev.upcomingItems.filter((i) => i.id !== event.item?.id),
              recentBids: event.recentBids || []
            };
          case 'NEW_BID':
            return {
              ...prev,
              activeItem: event.item || prev.activeItem,
              recentBids: Array.isArray(event.recentBids) ? event.recentBids : prev.recentBids
            };
          case 'ITEM_SOLD':
            return {
              ...prev,
              activeItem: null,
              soldItems: event.item && !prev.soldItems.some((i) => i.id === event.item.id)
                ? [event.item, ...prev.soldItems]
                : prev.soldItems,
              participants: event.participant
                ? prev.participants.map((p) => (p.id === event.participant.id ? event.participant : p))
                : prev.participants
            };
          case 'ITEM_UNSOLD':
            return {
              ...prev,
              activeItem: null,
              unsoldItems: event.item && !prev.unsoldItems.some((i) => i.id === event.item.id)
                ? [event.item, ...prev.unsoldItems]
                : prev.unsoldItems
            };
          default:
            return prev;
        }
      });
    });
  }, [roomCode, subscribeRoom]);

  // Select default participant once room loads if current selection is invalid
  useEffect(() => {
    if (!room || room.participants.length === 0) return;
    if (!activeParticipantId || !room.participants.some((p) => p.id === activeParticipantId)) {
      setActiveParticipantId(room.participants[0].id);
    }
  }, [room, activeParticipantId]);

  const selectParticipant = (pid) => {
    setActiveParticipantId(pid);
    try {
      localStorage.setItem(`aurabid_participant_${roomCode}`, String(pid));
    } catch {
      // Ignore storage errors
    }
  };

  const hostHeaders = () => {
    const headers = { 'Content-Type': 'application/json' };
    if (hostToken.trim()) {
      headers['X-Host-Token'] = hostToken.trim();
    }
    return headers;
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    setActionError('');
    setActionNotice('');
    setBusy(true);
    try {
      const response = await fetch(`/api/auctions/${encodeURIComponent(roomCode)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participantName: participantName.trim() })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || 'Could not join room.');
      }
      setParticipantName('');
      selectParticipant(data.id);
      setActionNotice(`${data.name} joined with budget ${formatMoney(data.remainingBudget)}.`);
      setRoom((prev) => (
        prev && !prev.participants.some((p) => p.id === data.id)
          ? { ...prev, participants: [...prev.participants, data] }
          : prev
      ));
    } catch (err) {
      setActionError(err.message || 'Join failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    setActionError('');
    setActionNotice('');
    setBusy(true);
    try {
      const response = await fetch(`/api/auctions/${encodeURIComponent(roomCode)}/items`, {
        method: 'POST',
        headers: hostHeaders(),
        body: JSON.stringify({
          name: newItemName.trim(),
          categoryOrRole: newItemRole.trim(),
          basePrice: Number(newItemBasePrice)
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || 'Could not add item.');
      }
      setNewItemName('');
      setActionNotice(`Added '${data.name}' to the upcoming queue.`);
      setRoom((prev) => (
        prev && !prev.upcomingItems.some((i) => i.id === data.id)
          ? { ...prev, upcomingItems: [...prev.upcomingItems, data] }
          : prev
      ));
    } catch (err) {
      setActionError(err.message || 'Failed to add item.');
    } finally {
      setBusy(false);
    }
  };

  const handleNextItem = async () => {
    setActionError('');
    setActionNotice('');
    setBusy(true);
    try {
      const response = await fetch(`/api/auctions/${encodeURIComponent(roomCode)}/next-item`, {
        method: 'POST',
        headers: hostHeaders()
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || 'Could not start next item.');
      }
      setActionNotice(`${data.name} is now LIVE.`);
      fetchRoomState();
    } catch (err) {
      setActionError(err.message || 'Failed to start next item.');
    } finally {
      setBusy(false);
    }
  };

  const handleHammer = async () => {
    setActionError('');
    setActionNotice('');
    setBusy(true);
    try {
      const response = await fetch(`/api/auctions/${encodeURIComponent(roomCode)}/hammer`, {
        method: 'POST',
        headers: hostHeaders()
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || 'Could not hammer item.');
      }
      setActionNotice(
        data.status === 'SOLD'
          ? `${data.name} SOLD to ${data.winnerParticipantName} for ${formatMoney(data.soldPrice)}!`
          : `${data.name} went UNSOLD.`
      );
      fetchRoomState();
    } catch (err) {
      setActionError(err.message || 'Hammer failed.');
    } finally {
      setBusy(false);
    }
  };

  const submitBid = async (amountValue) => {
    if (!room?.activeItem) return;
    if (!activeParticipantId) {
      setActionError('Join as a participant before placing a bid.');
      return;
    }

    setActionError('');
    setActionNotice('');
    setBusy(true);
    try {
      const response = await fetch(`/api/auctions/${encodeURIComponent(roomCode)}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participantId: activeParticipantId,
          itemId: room.activeItem.id,
          bidAmount: Number(amountValue)
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || `Bid rejected (HTTP ${response.status})`);
      }
      setBidAmount('');
      setActionNotice(`Bid placed: ${formatMoney(data.bidAmount)} by ${data.participantName}`);
      fetchRoomState();
    } catch (err) {
      setActionError(err.message || 'Bid failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Container className="py-5 text-center" style={{ color: '#A3B3CE' }}>
        Loading room {roomCode}...
      </Container>
    );
  }

  if (!room) {
    return (
      <Container className="py-5 text-center">
        <div className="ipl-panel p-5">
          <h2 className="ipl-display fw-bold text-white mb-2">Room Not Found</h2>
          <p style={{ color: '#A3B3CE' }}>{loadError || `No room exists for code '${roomCode}'.`}</p>
          <div className="d-flex justify-content-center gap-2 mt-3 flex-wrap">
            <Link to="/" className="ipl-btn-gold text-decoration-none">Back to Rooms</Link>
            <Link to="/newauction" className="ipl-btn-ghost text-decoration-none">Create Room</Link>
          </div>
        </div>
      </Container>
    );
  }

  const activeItem = room.activeItem;
  const activeParticipant = room.participants.find((p) => p.id === activeParticipantId) || null;
  const minNextBid = activeItem
    ? activeItem.currentBid !== null && activeItem.currentBid !== undefined
      ? Number(activeItem.currentBid) + 1
      : Number(activeItem.basePrice)
    : 0;

  const currentTabItems = activeTab === 'UPCOMING'
    ? room.upcomingItems
    : activeTab === 'SOLD'
      ? room.soldItems
      : room.unsoldItems;

  return (
    <Container fluid="xl" className="px-3 px-md-4 my-4">
      {/* Room Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
        <div>
          <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
            <Link to="/" className="ipl-btn-ghost text-decoration-none" style={{ fontSize: '0.78rem', padding: '0.25rem 0.65rem' }}>
              ← Rooms
            </Link>
            <span
              className="ipl-display px-2 py-0 rounded fw-bold"
              style={{
                fontSize: '0.82rem',
                background: 'rgba(255, 215, 0, 0.14)',
                border: '1px solid rgba(255, 215, 0, 0.45)',
                color: '#FFD700'
              }}
            >
              {room.roomCode}
            </span>
            <span className="ipl-badge-role" style={{ fontSize: '0.72rem' }}>
              {isConnected ? 'WebSocket Connected' : 'Polling Mode'}
            </span>
          </div>
          <h1 className="ipl-player-name" style={{ fontSize: '2.1rem' }}>
            {room.title}
          </h1>
        </div>

        <button type="button" className="ipl-btn-ghost" onClick={() => fetchRoomState()}>
          Refresh Snapshot
        </button>
      </div>

      {/* Status / Validation Banners */}
      {actionError && (
        <div
          role="alert"
          className="mb-3 px-3 py-2 rounded"
          style={{
            background: 'rgba(239, 68, 68, 0.16)',
            border: '1px solid rgba(239, 68, 68, 0.5)',
            color: '#FCA5A5',
            fontSize: '0.9rem'
          }}
        >
          {actionError}
        </div>
      )}
      {actionNotice && !actionError && (
        <div
          role="status"
          className="mb-3 px-3 py-2 rounded"
          style={{
            background: 'rgba(16, 185, 129, 0.14)',
            border: '1px solid rgba(16, 185, 129, 0.45)',
            color: '#6EE7B7',
            fontSize: '0.9rem'
          }}
        >
          {actionNotice}
        </div>
      )}

      <Row className="g-3">
        {/* Left: Live Stage + Queue */}
        <Col lg="8">
          <div className="ipl-stage-card p-4 mb-3">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <span className={`ipl-gavel-pill ${activeItem ? 'ipl-gavel-bidding' : 'ipl-gavel-unsold'}`}>
                {activeItem ? 'LIVE ON STAGE' : 'STANDBY'}
              </span>
              <div className="d-flex gap-2 flex-wrap">
                <button
                  type="button"
                  className="ipl-btn-gold"
                  disabled={busy || Boolean(activeItem) || room.upcomingItems.length === 0}
                  onClick={handleNextItem}
                >
                  Next Item
                </button>
                <button
                  type="button"
                  className="ipl-btn-emerald"
                  disabled={busy || !activeItem}
                  onClick={handleHammer}
                >
                  {activeItem?.leadingParticipantName ? 'Hammer SOLD' : 'Hammer UNSOLD'}
                </button>
              </div>
            </div>

            {activeItem ? (
              <>
                <div className="mb-3">
                  <span className="ipl-badge-role">{activeItem.categoryOrRole}</span>
                  <h2 className="ipl-player-name mt-2 mb-1">{activeItem.name}</h2>
                  <span style={{ color: '#94A3B8', fontSize: '0.86rem' }}>
                    Base Price: <strong style={{ color: '#F8FAFC' }}>{formatMoney(activeItem.basePrice)}</strong>
                    {' · '}Version #{activeItem.version}
                  </span>
                </div>

                <div
                  className="p-3 rounded-3 d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3"
                  style={{ background: 'rgba(6, 11, 26, 0.85)', border: '1px solid rgba(255, 215, 0, 0.35)' }}
                >
                  <div>
                    <span className="ipl-stat-label mb-1">
                      {activeItem.currentBid !== null && activeItem.currentBid !== undefined
                        ? 'Current Highest Bid'
                        : 'Opening Base Price'}
                    </span>
                    <div className="ipl-bid-amount" style={{ color: '#FFD700' }}>
                      {formatMoney(activeItem.currentBid ?? activeItem.basePrice)}
                    </div>
                  </div>
                  <div className="text-end">
                    <span className="ipl-stat-label mb-1">Leading Bidder</span>
                    <div className="ipl-display fw-bold" style={{ fontSize: '1.35rem', color: activeItem.leadingParticipantName ? '#10B981' : '#6C7FA0' }}>
                      {activeItem.leadingParticipantName || 'No bids yet'}
                    </div>
                  </div>
                </div>

                {/* Bidding Bar */}
                <div className="p-3 rounded-3" style={{ background: 'rgba(17, 24, 39, 0.72)', border: '1px solid #243356' }}>
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                    <span style={{ color: '#A3B3CE', fontSize: '0.84rem' }}>
                      Bidding as:{' '}
                      <strong style={{ color: '#FFD700' }}>
                        {activeParticipant ? `${activeParticipant.name} (${formatMoney(activeParticipant.remainingBudget)} left)` : 'Join below first'}
                      </strong>
                    </span>
                    <div className="d-flex gap-2 flex-wrap">
                      {[0, 1, 5, 10].map((inc) => {
                        const target = activeItem.currentBid !== null && activeItem.currentBid !== undefined
                          ? Number(activeItem.currentBid) + (inc === 0 ? 0.5 : inc)
                          : Number(activeItem.basePrice) + inc;
                        const label = inc === 0
                          ? (activeItem.currentBid != null ? '+0.50' : `Base ${formatMoney(target)}`)
                          : `+${inc}`;
                        return (
                          <button
                            key={inc}
                            type="button"
                            className="ipl-btn-ghost"
                            disabled={busy || !activeParticipant}
                            onClick={() => submitBid(target)}
                          >
                            {label} ({formatMoney(target)})
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <form
                    className="d-flex gap-2 mt-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitBid(bidAmount);
                    }}
                  >
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="form-control ipl-input ipl-tabular"
                      placeholder={`Custom bid (min ${formatMoney(minNextBid)})`}
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      required
                    />
                    <button type="submit" className="ipl-btn-gold px-4" disabled={busy || !activeParticipant}>
                      Place Bid
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <div className="py-5 text-center">
                <h3 className="ipl-display fw-bold mb-2" style={{ color: '#F8FAFC', fontSize: '1.8rem' }}>
                  {room.upcomingItems.length > 0 ? 'Ready for the Next Item' : 'Queue Complete'}
                </h3>
                <p className="mb-3" style={{ color: '#94A3B8' }}>
                  {room.upcomingItems.length > 0
                    ? `Click "Next Item" to bring ${room.upcomingItems[0].name} onto the live stage.`
                    : 'Add more items in the Host Controls panel to keep the auction going.'}
                </p>
              </div>
            )}
          </div>

          {/* Item Queue Tabs */}
          <div className="ipl-panel p-3 p-md-4">
            <div className="d-flex flex-wrap gap-2 mb-3">
              {[
                { key: 'UPCOMING', label: `Upcoming (${room.upcomingItems.length})` },
                { key: 'SOLD', label: `Sold (${room.soldItems.length})` },
                { key: 'UNSOLD', label: `Unsold (${room.unsoldItems.length})` }
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`ipl-filter-chip ${activeTab === t.key ? 'is-active' : ''}`}
                  onClick={() => setActiveTab(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {currentTabItems.length === 0 ? (
              <p className="text-center py-4 mb-0" style={{ color: '#6C7FA0', fontSize: '0.88rem' }}>
                No {activeTab.toLowerCase()} items in this room.
              </p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {currentTabItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded d-flex justify-content-between align-items-center flex-wrap gap-2"
                    style={{ background: 'rgba(6, 11, 26, 0.72)', border: '1px solid #243356' }}
                  >
                    <div>
                      <div className="ipl-display fw-bold" style={{ color: '#F8FAFC', fontSize: '1.15rem' }}>
                        {item.name}
                      </div>
                      <span style={{ color: '#94A3B8', fontSize: '0.8rem' }}>
                        {item.categoryOrRole} · Base {formatMoney(item.basePrice)}
                      </span>
                    </div>
                    <div className="text-end">
                      {item.status === 'SOLD' ? (
                        <>
                          <div className="ipl-display fw-bold ipl-tabular" style={{ color: '#10B981', fontSize: '1.15rem' }}>
                            {formatMoney(item.soldPrice)}
                          </div>
                          <span style={{ color: '#A3B3CE', fontSize: '0.76rem' }}>
                            Won by {item.winnerParticipantName}
                          </span>
                        </>
                      ) : (
                        <span className="ipl-badge-role" style={{ fontSize: '0.72rem' }}>
                          {item.status}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Col>

        {/* Right: Participants, Join, Host Controls, Recent Bids */}
        <Col lg="4">
          {/* Participants Purse Board */}
          <div className="ipl-panel p-3 mb-3">
            <div className="d-flex justify-content-between align-items-center mb-2 pb-2" style={{ borderBottom: '1px solid #243356' }}>
              <h5 className="ipl-display fw-bold mb-0" style={{ color: '#FFD700', fontSize: '1.2rem' }}>
                Participants ({room.participants.length})
              </h5>
              <span style={{ color: '#6C7FA0', fontSize: '0.72rem' }}>Click to switch bidder</span>
            </div>
            <div className="d-flex flex-column gap-2">
              {room.participants.map((p) => {
                const isSelected = p.id === activeParticipantId;
                const isLeading = activeItem?.leadingParticipantId === p.id;
                const pct = p.initialBudget > 0 ? Math.min(100, (Number(p.remainingBudget) / Number(p.initialBudget)) * 100) : 0;
                return (
                  <div
                    key={p.id}
                    onClick={() => selectParticipant(p.id)}
                    className={`ipl-leader-row ${isSelected ? 'is-active' : ''} ${isLeading ? 'is-leading' : ''}`}
                  >
                    <div className="d-flex justify-content-between align-items-center gap-2">
                      <div>
                        <div className="ipl-display fw-bold" style={{ color: '#F8FAFC', fontSize: '1.05rem' }}>
                          {p.name}
                          {isLeading && (
                            <span className="ms-2 px-1 rounded" style={{ fontSize: '0.62rem', background: '#10B981', color: '#0A1128' }}>
                              LEADING
                            </span>
                          )}
                        </div>
                        <span style={{ color: '#6C7FA0', fontSize: '0.72rem' }}>ID #{p.id}</span>
                      </div>
                      <div className="text-end">
                        <div className="ipl-display fw-bold ipl-tabular" style={{ color: '#FFD700', fontSize: '1.1rem' }}>
                          {formatMoney(p.remainingBudget)}
                        </div>
                        <span style={{ color: '#6C7FA0', fontSize: '0.66rem' }}>
                          of {formatMoney(p.initialBudget)}
                        </span>
                      </div>
                    </div>
                    <div className="ipl-progress">
                      <div className="ipl-progress-bar" style={{ width: `${pct}%`, background: '#FFD700' }} />
                    </div>
                  </div>
                );
              })}
              {room.participants.length === 0 && (
                <p className="mb-0 text-center py-2" style={{ color: '#6C7FA0', fontSize: '0.84rem' }}>
                  No participants yet.
                </p>
              )}
            </div>

            <form onSubmit={handleJoin} className="mt-3 pt-3" style={{ borderTop: '1px solid #243356' }}>
              <label className="ipl-label">Join as New Participant</label>
              <div className="d-flex gap-2">
                <input
                  type="text"
                  className="form-control ipl-input"
                  placeholder="Team / bidder name"
                  value={participantName}
                  onChange={(e) => setParticipantName(e.target.value)}
                  required
                />
                <button type="submit" className="ipl-btn-gold" disabled={busy}>
                  Join
                </button>
              </div>
            </form>
          </div>

          {/* Host Controls: Add Item */}
          <div className="ipl-panel p-3 mb-3">
            <h5 className="ipl-display fw-bold mb-2 pb-2" style={{ color: '#FFD700', fontSize: '1.15rem', borderBottom: '1px solid #243356' }}>
              Host Controls · Add Item
            </h5>
            <form onSubmit={handleAddItem} className="d-flex flex-column gap-2">
              <input
                type="text"
                className="form-control ipl-input"
                placeholder="Item / Player name"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                required
              />
              <div className="d-flex gap-2">
                <input
                  type="text"
                  className="form-control ipl-input"
                  placeholder="Category / Role"
                  value={newItemRole}
                  onChange={(e) => setNewItemRole(e.target.value)}
                  required
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="form-control ipl-input ipl-tabular"
                  style={{ maxWidth: '120px' }}
                  placeholder="Base"
                  value={newItemBasePrice}
                  onChange={(e) => setNewItemBasePrice(e.target.value)}
                  required
                />
              </div>
              <input
                type="text"
                className="form-control ipl-input"
                style={{ fontSize: '0.78rem' }}
                placeholder="Host token (optional if testing)"
                value={hostToken}
                onChange={(e) => {
                  setHostToken(e.target.value);
                  try {
                    localStorage.setItem(`aurabid_host_${roomCode}`, e.target.value);
                  } catch {
                    // Ignore
                  }
                }}
              />
              <button type="submit" className="ipl-btn-ghost w-100" disabled={busy}>
                + Add to Queue
              </button>
            </form>
          </div>

          {/* Recent Bid Audit Log */}
          <div className="ipl-panel p-3">
            <h5 className="ipl-display fw-bold mb-2 pb-2" style={{ color: '#FFD700', fontSize: '1.15rem', borderBottom: '1px solid #243356' }}>
              Recent Bid History
            </h5>
            <div className="d-flex flex-column gap-2" style={{ maxHeight: '260px', overflowY: 'auto' }}>
              {room.recentBids && room.recentBids.length > 0 ? (
                room.recentBids.map((b, idx) => (
                  <div
                    key={b.id}
                    className="p-2 px-3 rounded d-flex justify-content-between align-items-center"
                    style={{
                      background: idx === 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(6, 11, 26, 0.65)',
                      border: `1px solid ${idx === 0 ? '#10B981' : '#243356'}`
                    }}
                  >
                    <div>
                      <div className="fw-semibold" style={{ color: '#F8FAFC', fontSize: '0.86rem' }}>
                        {b.participantName}
                      </div>
                      <div style={{ color: '#6C7FA0', fontSize: '0.72rem' }}>
                        {b.itemName}
                      </div>
                    </div>
                    <span className="ipl-display fw-bold ipl-tabular" style={{ color: idx === 0 ? '#10B981' : '#FFD700', fontSize: '1.05rem' }}>
                      {formatMoney(b.bidAmount)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="mb-0 text-center py-3" style={{ color: '#6C7FA0', fontSize: '0.84rem' }}>
                  No bids recorded yet.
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
