import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { SocketContext } from '../../contexts/SocketContextProvider';
import { UserContext } from '../../contexts/UserContextProvider';

const formatMoney = (value) =>
  (Number(value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const AuctionDetail = () => {
  const { roomCode: paramRoomCode, id } = useParams();
  const roomCode = decodeURIComponent(paramRoomCode || id || '').trim().toUpperCase();
  const { isConnected, subscribeRoom } = useContext(SocketContext);
  const { isAuthenticated, token, authFetch } = useContext(UserContext);

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [needsInvite, setNeedsInvite] = useState(false);
  const [inviteCode, setInviteCode] = useState('');

  // Join room state
  const [participantName, setParticipantName] = useState('');

  // Host state
  const [hostToken, setHostToken] = useState(() => {
    try {
      return sessionStorage.getItem(`aurabid_host_${roomCode}`) || '';
    } catch {
      return '';
    }
  });
  const [editingRoom, setEditingRoom] = useState(false);
  const [editRoomTitle, setEditRoomTitle] = useState('');
  const [editRoomDesc, setEditRoomDesc] = useState('');

  // Item create/edit state
  const [newItemName, setNewItemName] = useState('');
  const [newItemRole, setNewItemRole] = useState('Batter');
  const [newItemPrice, setNewItemPrice] = useState('2.00');
  const [editingItemId, setEditingItemId] = useState(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemRole, setEditItemRole] = useState('');
  const [editItemPrice, setEditItemPrice] = useState('');

  // Bidding / feedback state
  const [bidAmount, setBidAmount] = useState('');
  const [activeTab, setActiveTab] = useState('UPCOMING');
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const hostHeaders = useCallback(() => {
    const h = { 'Content-Type': 'application/json' };
    if (hostToken.trim()) h['X-Host-Token'] = hostToken.trim();
    return h;
  }, [hostToken]);

  const fetchRoomState = useCallback(async (signal, overrideInvite = '') => {
    if (!roomCode) return;
    setLoading(true);
    setLoadError('');
    setNeedsInvite(false);
    try {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const code = (overrideInvite || inviteCode || '').trim().toUpperCase();
      if (code) headers['X-Invite-Code'] = code;

      const response = await fetch(`/api/auctions/${encodeURIComponent(roomCode)}`, { headers, signal });
      const data = await response.json().catch(() => ({}));
      if (response.status === 403) {
        setRoom(null);
        setNeedsInvite(true);
        setLoadError(data.message || 'This is a private room. Enter a valid invitation code.');
        return;
      }
      if (!response.ok) {
        throw new Error(data.message || `Room '${roomCode}' not found`);
      }
      setRoom(data);
      setEditRoomTitle(data.title || '');
      setEditRoomDesc(data.description || '');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      setRoom(null);
      setLoadError(err.message || 'Could not load room state.');
    } finally {
      if (!signal || !signal.aborted) setLoading(false);
    }
  }, [roomCode, token, inviteCode]);

  useEffect(() => {
    const controller = new AbortController();
    fetchRoomState(controller.signal);
    return () => controller.abort();
  }, [fetchRoomState]);

  useEffect(() => {
    if (!roomCode) return undefined;
    return subscribeRoom(roomCode, (event) => {
      if (!event || !event.type) return;
      if (event.message) setActionNotice(event.message);
      fetchRoomState();
    });
  }, [roomCode, subscribeRoom, fetchRoomState]);

  const handleJoin = async (e) => {
    e.preventDefault();
    setActionError('');
    setActionNotice('');
    setBusy(true);
    try {
      const response = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participantName: participantName.trim(),
          invitationCode: inviteCode.trim() || undefined
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not join room.');
      setParticipantName('');
      setActionNotice(`Joined as ${data.name} with budget ${formatMoney(data.remainingBudget)}.`);
      await fetchRoomState();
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
      const response = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/items`, {
        method: 'POST',
        headers: hostHeaders(),
        body: JSON.stringify({
          name: newItemName.trim(),
          categoryOrRole: newItemRole.trim(),
          basePrice: Number(newItemPrice)
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not add item.');
      setNewItemName('');
      setActionNotice(`Added '${data.name}' to the queue.`);
      await fetchRoomState();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveItemEdit = async (itemId) => {
    setActionError('');
    setBusy(true);
    try {
      const response = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/items/${itemId}`, {
        method: 'PUT',
        headers: hostHeaders(),
        body: JSON.stringify({
          name: editItemName.trim(),
          categoryOrRole: editItemRole.trim(),
          basePrice: Number(editItemPrice)
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not update item.');
      setEditingItemId(null);
      setActionNotice(`Updated '${data.name}'.`);
      await fetchRoomState();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteItem = async (itemId) => {
    setActionError('');
    setBusy(true);
    try {
      const response = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/items/${itemId}`, {
        method: 'DELETE',
        headers: hostHeaders()
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not remove item.');
      setActionNotice('Item removed from queue.');
      await fetchRoomState();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRoomEdit = async (e) => {
    e.preventDefault();
    setActionError('');
    setBusy(true);
    try {
      const response = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}`, {
        method: 'PUT',
        headers: hostHeaders(),
        body: JSON.stringify({
          title: editRoomTitle.trim(),
          description: editRoomDesc.trim() || undefined
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not update room.');
      setEditingRoom(false);
      setActionNotice('Room details updated.');
      await fetchRoomState();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleHostAction = async (path, successText) => {
    setActionError('');
    setActionNotice('');
    setBusy(true);
    try {
      const response = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/${path}`, {
        method: 'POST',
        headers: hostHeaders()
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || `Action failed (HTTP ${response.status})`);
      setActionNotice(successText(data));
      await fetchRoomState();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitBid = async (amountValue) => {
    if (!room?.activeItem) return;
    setActionError('');
    setActionNotice('');
    setBusy(true);
    try {
      const response = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: room.activeItem.id,
          bidAmount: Number(amountValue)
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || `Bid rejected (HTTP ${response.status})`);
      setBidAmount('');
      setActionNotice(`Bid placed: ${formatMoney(data.bidAmount)} by ${data.participantName}`);
      await fetchRoomState();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Container className="py-5 text-center" style={{ color: '#A3B3CE' }}>
        <div className="spinner-border text-warning mb-2" role="status" />
        <div>Loading room {roomCode}...</div>
      </Container>
    );
  }

  if (needsInvite) {
    return (
      <Container className="py-5">
        <div className="ipl-panel p-4 p-md-5 mx-auto text-center" style={{ maxWidth: '500px' }}>
          <span className="ipl-badge-overseas mb-2 d-inline-block">Private Room</span>
          <h2 className="ipl-display fw-bold text-white mb-2">{roomCode}</h2>
          <p className="small mb-3" style={{ color: '#A3B3CE' }}>{loadError}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchRoomState(undefined, inviteCode);
            }}
            className="d-flex flex-column gap-2"
          >
            <input
              type="text"
              className="form-control ipl-input text-uppercase text-center"
              placeholder="Enter Invitation Code"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              required
            />
            <button type="submit" className="ipl-btn-gold">Unlock Room</button>
            <Link to="/" className="ipl-btn-ghost text-decoration-none mt-1">← Back to Rooms</Link>
          </form>
        </div>
      </Container>
    );
  }

  if (!room) {
    return (
      <Container className="py-5 text-center">
        <div className="ipl-panel p-5">
          <h2 className="ipl-display fw-bold text-white mb-2">Room Not Found</h2>
          <p style={{ color: '#A3B3CE' }}>{loadError || `No room exists for code '${roomCode}'.`}</p>
          <Link to="/" className="ipl-btn-gold text-decoration-none">Back to Rooms</Link>
        </div>
      </Container>
    );
  }

  const isHost = Boolean(room.isCurrentUserHost);
  const myParticipant = room.participants.find((p) => p.id === room.currentUserParticipantId) || null;
  const activeItem = room.activeItem;
  const isCompleted = room.status === 'COMPLETED';
  const minNextBid = activeItem
    ? activeItem.currentBid != null ? Number(activeItem.currentBid) + 1 : Number(activeItem.basePrice)
    : 0;

  const currentTabItems = activeTab === 'UPCOMING'
    ? room.upcomingItems
    : activeTab === 'SOLD'
      ? room.soldItems
      : room.unsoldItems;

  return (
    <Container fluid="xl" className="px-3 px-md-4 my-4">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
        <div>
          <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
            <Link to="/" className="ipl-btn-ghost text-decoration-none" style={{ fontSize: '0.78rem', padding: '0.25rem 0.65rem' }}>
              ← Explore
            </Link>
            <span className="ipl-display px-2 py-0 rounded fw-bold" style={{ fontSize: '0.82rem', background: 'rgba(255, 215, 0, 0.14)', border: '1px solid rgba(255, 215, 0, 0.45)', color: '#FFD700' }}>
              {room.roomCode}
            </span>
            <span className="ipl-badge-role" style={{ fontSize: '0.72rem' }}>{room.status}</span>
            {room.isPrivate && <span className="ipl-badge-overseas" style={{ fontSize: '0.68rem' }}>PRIVATE</span>}
            <span className="badge bg-dark border border-secondary text-light">
              {isConnected ? 'STOMP Live' : 'Standby'}
            </span>
          </div>
          <h1 className="ipl-player-name" style={{ fontSize: '2.1rem' }}>{room.title}</h1>
          <div className="small" style={{ color: '#94A3B8' }}>
            Host: <strong className="text-white">{room.hostName}</strong> · Created{' '}
            {room.createdAt ? new Date(room.createdAt).toLocaleString() : '—'}
          </div>
          {room.description && <p className="mb-0 mt-1 small" style={{ color: '#A3B3CE' }}>{room.description}</p>}
        </div>

        <div className="d-flex gap-2 flex-wrap">
          {isHost && !isCompleted && (
            <>
              <button type="button" className="ipl-btn-ghost" onClick={() => setEditingRoom((v) => !v)}>
                {editingRoom ? 'Cancel Edit' : 'Edit Room'}
              </button>
              <button
                type="button"
                className="btn btn-outline-danger btn-sm"
                disabled={busy}
                onClick={() => handleHostAction('close', () => 'Auction room closed.')}
              >
                Close Room
              </button>
            </>
          )}
          <button type="button" className="ipl-btn-ghost" onClick={() => fetchRoomState()}>Refresh</button>
        </div>
      </div>

      {/* Host Edit Room Drawer */}
      {isHost && editingRoom && (
        <form onSubmit={handleSaveRoomEdit} className="ipl-panel p-3 mb-3">
          <Row className="g-2 align-items-end">
            <Col md="4">
              <label className="ipl-label">Title</label>
              <input className="form-control ipl-input" value={editRoomTitle} onChange={(e) => setEditRoomTitle(e.target.value)} required />
            </Col>
            <Col md="6">
              <label className="ipl-label">Description</label>
              <input className="form-control ipl-input" value={editRoomDesc} onChange={(e) => setEditRoomDesc(e.target.value)} />
            </Col>
            <Col md="2">
              <button type="submit" className="ipl-btn-gold w-100" disabled={busy}>Save</button>
            </Col>
          </Row>
        </form>
      )}

      {actionError && <div role="alert" className="alert alert-danger py-2 small">{actionError}</div>}
      {actionNotice && !actionError && <div role="status" className="alert alert-success py-2 small">{actionNotice}</div>}

      <Row className="g-3">
        <Col lg="8">
          <div className="ipl-stage-card p-4 mb-3">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <span className={`ipl-gavel-pill ${activeItem ? 'ipl-gavel-bidding' : isCompleted ? 'ipl-gavel-unsold' : 'ipl-gavel-once'}`}>
                {isCompleted ? 'COMPLETED' : activeItem ? 'LIVE ON STAGE' : 'STANDBY'}
              </span>
              {isHost && !isCompleted && (
                <div className="d-flex gap-2 flex-wrap">
                  <button
                    type="button"
                    className="ipl-btn-gold"
                    disabled={busy || Boolean(activeItem) || room.upcomingItems.length === 0}
                    onClick={() => handleHostAction('next-item', (d) => `${d.name} is now LIVE!`)}
                  >
                    Next Item
                  </button>
                  <button
                    type="button"
                    className="ipl-btn-emerald"
                    disabled={busy || !activeItem}
                    onClick={() => handleHostAction('hammer', (d) => (
                      d.status === 'SOLD'
                        ? `${d.name} SOLD to ${d.winnerParticipantName} for ${formatMoney(d.soldPrice)}!`
                        : `${d.name} went UNSOLD.`
                    ))}
                  >
                    {activeItem?.leadingParticipantName ? 'Hammer SOLD' : 'Hammer UNSOLD'}
                  </button>
                </div>
              )}
            </div>

            {activeItem ? (
              <>
                <span className="ipl-badge-role">{activeItem.categoryOrRole}</span>
                <h2 className="ipl-player-name mt-2 mb-1">{activeItem.name}</h2>
                <span className="small" style={{ color: '#94A3B8' }}>
                  Base Price: <strong className="text-white">{formatMoney(activeItem.basePrice)}</strong>
                </span>

                <div className="p-3 rounded-3 d-flex justify-content-between align-items-center flex-wrap gap-3 my-3" style={{ background: 'rgba(6, 11, 26, 0.85)', border: '1px solid rgba(255, 215, 0, 0.35)' }}>
                  <div>
                    <span className="ipl-stat-label mb-1">
                      {activeItem.currentBid != null ? 'Current Highest Bid' : 'Opening Base Price'}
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

                {myParticipant && !isCompleted ? (
                  <div className="p-3 rounded-3" style={{ background: 'rgba(17, 24, 39, 0.72)', border: '1px solid #243356' }}>
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                      <span className="small" style={{ color: '#A3B3CE' }}>
                        Bidding as <strong style={{ color: '#FFD700' }}>{myParticipant.name}</strong> ({formatMoney(myParticipant.remainingBudget)} left)
                      </span>
                      <div className="d-flex gap-2 flex-wrap">
                        {[0, 1, 5, 10].map((inc) => {
                          const target = activeItem.currentBid != null
                            ? Number(activeItem.currentBid) + (inc === 0 ? 0.5 : inc)
                            : Number(activeItem.basePrice) + inc;
                          return (
                            <button
                              key={inc}
                              type="button"
                              className="ipl-btn-ghost"
                              disabled={busy}
                              onClick={() => submitBid(target)}
                            >
                              {inc === 0 ? (activeItem.currentBid != null ? '+0.50' : 'Base') : `+${inc}`} ({formatMoney(target)})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <form
                      className="d-flex gap-2"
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
                      <button type="submit" className="ipl-btn-gold px-4" disabled={busy}>Place Bid</button>
                    </form>
                  </div>
                ) : (
                  <div className="small p-2 rounded" style={{ background: 'rgba(6,11,26,0.6)', color: '#A3B3CE' }}>
                    {isCompleted
                      ? 'This room is closed.'
                      : isAuthenticated
                        ? 'Join this room as a participant on the right to place live bids.'
                        : <><Link to="/login" style={{ color: '#FFD700' }}>Sign in</Link> and join this room to place bids.</>}
                  </div>
                )}
              </>
            ) : (
              <div className="py-5 text-center">
                <h3 className="ipl-display fw-bold text-white mb-2">
                  {isCompleted ? 'Auction Completed' : room.upcomingItems.length > 0 ? 'Waiting for Next Item' : 'No Items in Queue'}
                </h3>
                <p className="mb-0" style={{ color: '#94A3B8' }}>
                  {isCompleted
                    ? 'Final results are available in the Sold / Unsold tabs below.'
                    : isHost && room.upcomingItems.length > 0
                      ? `Click "Next Item" to start ${room.upcomingItems[0].name}.`
                      : 'Items queued by the host will appear here.'}
                </p>
              </div>
            )}
          </div>

          {/* Item Queue Tabs with Host Edit/Delete */}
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
              <p className="text-center py-4 mb-0 small" style={{ color: '#6C7FA0' }}>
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
                    {editingItemId === item.id ? (
                      <div className="d-flex flex-wrap gap-2 w-100">
                        <input className="form-control form-control-sm ipl-input" style={{ flex: 2 }} value={editItemName} onChange={(e) => setEditItemName(e.target.value)} />
                        <input className="form-control form-control-sm ipl-input" style={{ flex: 1 }} value={editItemRole} onChange={(e) => setEditItemRole(e.target.value)} />
                        <input type="number" step="0.01" className="form-control form-control-sm ipl-input" style={{ maxWidth: '100px' }} value={editItemPrice} onChange={(e) => setEditItemPrice(e.target.value)} />
                        <button type="button" className="ipl-btn-gold" disabled={busy} onClick={() => handleSaveItemEdit(item.id)}>Save</button>
                        <button type="button" className="ipl-btn-ghost" onClick={() => setEditingItemId(null)}>Cancel</button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="ipl-display fw-bold text-white" style={{ fontSize: '1.12rem' }}>{item.name}</div>
                          <span className="small" style={{ color: '#94A3B8' }}>
                            {item.categoryOrRole} · Base {formatMoney(item.basePrice)}
                          </span>
                        </div>
                        <div className="d-flex align-items-center gap-2">
                          {item.status === 'SOLD' ? (
                            <div className="text-end">
                              <div className="ipl-display fw-bold ipl-tabular" style={{ color: '#10B981', fontSize: '1.1rem' }}>
                                {formatMoney(item.soldPrice)}
                              </div>
                              <span className="small" style={{ color: '#A3B3CE' }}>Won by {item.winnerParticipantName}</span>
                            </div>
                          ) : isHost && item.status === 'UPCOMING' && !isCompleted ? (
                            <>
                              <button
                                type="button"
                                className="ipl-btn-ghost"
                                onClick={() => {
                                  setEditingItemId(item.id);
                                  setEditItemName(item.name);
                                  setEditItemRole(item.categoryOrRole);
                                  setEditItemPrice(String(item.basePrice));
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm"
                                disabled={busy}
                                onClick={() => handleDeleteItem(item.id)}
                              >
                                Remove
                              </button>
                            </>
                          ) : (
                            <span className="ipl-badge-role" style={{ fontSize: '0.7rem' }}>{item.status}</span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Col>

        <Col lg="4">
          <div className="ipl-panel p-3 mb-3">
            <h5 className="ipl-display fw-bold mb-2 pb-2" style={{ color: '#FFD700', borderBottom: '1px solid #243356' }}>
              Participants ({room.participants.length})
            </h5>
            <div className="d-flex flex-column gap-2">
              {room.participants.map((p) => {
                const isMe = p.id === room.currentUserParticipantId;
                const isLeading = activeItem?.leadingParticipantId === p.id;
                const pct = p.initialBudget > 0 ? Math.min(100, (Number(p.remainingBudget) / Number(p.initialBudget)) * 100) : 0;
                return (
                  <div key={p.id} className={`ipl-leader-row ${isMe ? 'is-active' : ''} ${isLeading ? 'is-leading' : ''}`}>
                    <div className="d-flex justify-content-between align-items-center gap-2">
                      <div className="ipl-display fw-bold text-white" style={{ fontSize: '1.02rem' }}>
                        {p.name}
                        {isMe && <span className="ms-1 badge bg-warning text-dark" style={{ fontSize: '0.6rem' }}>YOU</span>}
                        {isLeading && <span className="ms-1 badge bg-success" style={{ fontSize: '0.6rem' }}>LEADING</span>}
                      </div>
                      <div className="text-end">
                        <div className="ipl-display fw-bold ipl-tabular" style={{ color: '#FFD700' }}>{formatMoney(p.remainingBudget)}</div>
                        <span style={{ color: '#6C7FA0', fontSize: '0.65rem' }}>of {formatMoney(p.initialBudget)}</span>
                      </div>
                    </div>
                    <div className="ipl-progress">
                      <div className="ipl-progress-bar" style={{ width: `${pct}%`, background: '#FFD700' }} />
                    </div>
                  </div>
                );
              })}
              {room.participants.length === 0 && (
                <p className="mb-0 text-center py-2 small" style={{ color: '#6C7FA0' }}>No participants yet.</p>
              )}
            </div>

            {!myParticipant && !isCompleted && (
              <div className="mt-3 pt-3" style={{ borderTop: '1px solid #243356' }}>
                {isAuthenticated ? (
                  <form onSubmit={handleJoin} className="d-flex flex-column gap-2">
                    <label className="ipl-label mb-0">Join Room</label>
                    <input
                      type="text"
                      className="form-control ipl-input"
                      placeholder="Your team / bidder name"
                      value={participantName}
                      onChange={(e) => setParticipantName(e.target.value)}
                      required
                    />
                    {room.isPrivate && !isHost && (
                      <input
                        type="text"
                        className="form-control ipl-input text-uppercase"
                        placeholder="Invitation code"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value)}
                        required
                      />
                    )}
                    <button type="submit" className="ipl-btn-gold" disabled={busy}>Join Room</button>
                  </form>
                ) : (
                  <Link to="/login" className="ipl-btn-gold d-block text-center text-decoration-none">
                    Sign In to Join Room
                  </Link>
                )}
              </div>
            )}
          </div>

          {isHost && !isCompleted && (
            <div className="ipl-panel p-3 mb-3">
              <h5 className="ipl-display fw-bold mb-2 pb-2" style={{ color: '#FFD700', borderBottom: '1px solid #243356' }}>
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
                    style={{ maxWidth: '110px' }}
                    value={newItemPrice}
                    onChange={(e) => setNewItemPrice(e.target.value)}
                    required
                  />
                </div>
                <input
                  type="text"
                  className="form-control ipl-input"
                  style={{ fontSize: '0.76rem' }}
                  placeholder="X-Host-Token (optional verification)"
                  value={hostToken}
                  onChange={(e) => setHostToken(e.target.value)}
                />
                <button type="submit" className="ipl-btn-ghost w-100" disabled={busy}>+ Add Item to Queue</button>
              </form>
            </div>
          )}

          <div className="ipl-panel p-3">
            <h5 className="ipl-display fw-bold mb-2 pb-2" style={{ color: '#FFD700', borderBottom: '1px solid #243356' }}>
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
                      <div className="fw-semibold text-white" style={{ fontSize: '0.86rem' }}>{b.participantName}</div>
                      <div style={{ color: '#6C7FA0', fontSize: '0.72rem' }}>{b.itemName}</div>
                    </div>
                    <span className="ipl-display fw-bold ipl-tabular" style={{ color: idx === 0 ? '#10B981' : '#FFD700', fontSize: '1.05rem' }}>
                      {formatMoney(b.bidAmount)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="mb-0 text-center py-3 small" style={{ color: '#6C7FA0' }}>No bids recorded yet.</p>
              )}
            </div>
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default AuctionDetail;
