import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { SocketContext } from '../../contexts/SocketContextProvider';
import { UserContext } from '../../contexts/UserContextProvider';
import AuctionItemDisplay from './AuctionItemDisplay';
import CountdownTimer from './CountdownTimer';
import BidPanel from './BidPanel';
import BidHistory from './BidHistory';
import HostControls from './HostControls';
import AuctionResults from './AuctionResults';
import AutoBidPanel from './AutoBidPanel';
import LiveChatPanel from './LiveChatPanel';

const formatMoney = (value) =>
  (Number(value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const LiveAuctionRoom = () => {
  const { roomCode: paramRoomCode, id } = useParams();
  const roomCode = decodeURIComponent(paramRoomCode || id || '').trim().toUpperCase();
  const { connectionStatus, subscribeRoom, subscribeErrors } = useContext(SocketContext);
  const { isAuthenticated, token, authFetch } = useContext(UserContext);

  const [room, setRoom] = useState(null);
  const [timer, setTimer] = useState({ durationSeconds: 30, secondsRemaining: 30, running: false, paused: false });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [needsInvite, setNeedsInvite] = useState(false);
  const [inviteCode, setInviteCode] = useState('');

  const [participantName, setParticipantName] = useState('');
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
  const [notice, setNotice] = useState(null); // { type: 'success' | 'warning' | 'danger' | 'info', text }
  const [busy, setBusy] = useState(false);
  const [isWatched, setIsWatched] = useState(false);

  const myParticipantIdRef = useRef(null);
  const prevLeaderIdRef = useRef(null);

  const showNotice = useCallback((type, text) => {
    if (text) setNotice({ type, text });
  }, []);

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
      if (data.timer) setTimer(data.timer);
      myParticipantIdRef.current = data.currentUserParticipantId || null;
      prevLeaderIdRef.current = data.activeItem?.leadingParticipantId || null;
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

  // Real-time STOMP room subscription — updates UI without refreshing the page
  useEffect(() => {
    if (!roomCode) return undefined;
    return subscribeRoom(roomCode, (event) => {
      if (!event || !event.type) return;

      if (event.timer) {
        setTimer(event.timer);
      }

      if (event.type === 'TIMER_TICK') {
        if (event.message) showNotice('warning', event.message);
        return;
      }
      if (event.type === 'TIMER_STARTED' || event.type === 'TIMER_RESUMED') {
        showNotice('info', event.message || 'Countdown timer is running');
        return;
      }
      if (event.type === 'TIMER_PAUSED') {
        showNotice('warning', event.message || 'Countdown timer paused by host');
        return;
      }

      if (event.type === 'NEW_BID') {
        const myId = myParticipantIdRef.current;
        const prevLeader = prevLeaderIdRef.current;
        const newLeader = event.item?.leadingParticipantId;
        prevLeaderIdRef.current = newLeader || null;

        if (myId && prevLeader === myId && newLeader !== myId) {
          showNotice('warning', `You were outbid! ${event.participant?.name || 'Another bidder'} bid ${formatMoney(event.item?.currentBid)}.`);
        } else if (myId && newLeader === myId) {
          showNotice('success', `Bid accepted! You lead at ${formatMoney(event.item?.currentBid)}. Timer reset to 30s.`);
        } else {
          showNotice('info', event.message);
        }

        setRoom((prev) => (
          prev
            ? {
                ...prev,
                activeItem: event.item || prev.activeItem,
                recentBids: Array.isArray(event.recentBids) ? event.recentBids : prev.recentBids
              }
            : prev
        ));
        return;
      }

      if (event.type === 'ITEM_LIVE') {
        prevLeaderIdRef.current = null;
        showNotice('info', event.message || 'A new item is LIVE!');
        fetchRoomState();
        return;
      }

      if (event.type === 'ITEM_SOLD') {
        showNotice('success', event.message || 'Item SOLD!');
        fetchRoomState();
        return;
      }

      if (event.type === 'ITEM_UNSOLD') {
        showNotice('warning', event.message || 'Item went UNSOLD.');
        fetchRoomState();
        return;
      }

      if (event.message) {
        showNotice('info', event.message);
      }
      fetchRoomState();
    });
  }, [roomCode, subscribeRoom, fetchRoomState, showNotice]);

  useEffect(() => subscribeErrors((err) => {
    showNotice('danger', err.message || 'WebSocket action rejected');
  }), [subscribeErrors, showNotice]);

  // Actions
  const handleJoin = async (e) => {
    e.preventDefault();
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
      showNotice('success', `Joined as ${data.name} with budget ${formatMoney(data.remainingBudget)}.`);
      await fetchRoomState();
    } catch (err) {
      showNotice('danger', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePlaceBid = async (amountValue) => {
    if (!room?.activeItem) return;
    setBusy(true);
    try {
      const response = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: room.activeItem.id, bidAmount: Number(amountValue) })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || `Bid rejected (HTTP ${response.status})`);
      showNotice('success', `Bid accepted: ${formatMoney(data.bidAmount)}. Timer reset to 30s.`);
      await fetchRoomState();
    } catch (err) {
      showNotice('danger', err.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || !roomCode) {
      setIsWatched(false);
      return undefined;
    }
    const controller = new AbortController();
    authFetch('/api/watchlist', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => setIsWatched(Array.isArray(list) && list.some((w) => w.roomCode === roomCode)))
      .catch(() => {});
    return () => controller.abort();
  }, [isAuthenticated, roomCode, authFetch]);

  const toggleWatchlist = async () => {
    if (!isAuthenticated) {
      showNotice('warning', 'Sign in to add rooms to your watchlist.');
      return;
    }
    try {
      const res = await authFetch(`/api/watchlist/${encodeURIComponent(roomCode)}`, {
        method: isWatched ? 'DELETE' : 'POST'
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Could not update watchlist');
      }
      setIsWatched((v) => !v);
      showNotice('success', isWatched ? 'Removed from watchlist.' : 'Added to your watchlist!');
    } catch (err) {
      showNotice('danger', err.message || 'Could not update watchlist');
    }
  };

  const downloadPdfReport = async () => {
    try {
      const res = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/report/pdf`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        showNotice('danger', body.message || 'Could not generate PDF report');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aurabid-report-${roomCode}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showNotice('danger', err.message || 'Could not generate PDF report');
    }
  };

  const callHostEndpoint = async (path, method = 'POST', bodyObj = null, okMsg = '') => {
    setBusy(true);
    try {
      const response = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}${path}`, {
        method,
        headers: hostHeaders(),
        body: bodyObj ? JSON.stringify(bodyObj) : undefined
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || `Action failed (HTTP ${response.status})`);
      if (okMsg) showNotice('success', typeof okMsg === 'function' ? okMsg(data) : okMsg);
      await fetchRoomState();
      return true;
    } catch (err) {
      showNotice('danger', err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (loading && !room) {
    return (
      <Container className="py-5 text-center" style={{ color: '#A3B3CE' }}>
        <div className="spinner-border text-warning mb-2" role="status" />
        <div>Loading live room {roomCode}...</div>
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
  const isCompleted = room.status === 'COMPLETED';
  const statusColor = connectionStatus === 'CONNECTED'
    ? 'bg-success'
    : connectionStatus === 'RECONNECTING' || connectionStatus === 'CONNECTING'
      ? 'bg-warning text-dark'
      : 'bg-secondary';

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
            <span className={`badge ${statusColor}`}>WS: {connectionStatus}</span>
          </div>
          <h1 className="ipl-player-name" style={{ fontSize: '2.1rem' }}>{room.title}</h1>
          <div className="small" style={{ color: '#94A3B8' }}>
            Host: <strong className="text-white">{room.hostName}</strong> · Created{' '}
            {room.createdAt ? new Date(room.createdAt).toLocaleString() : '—'}
          </div>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          {isAuthenticated && (
            <button type="button" className="ipl-btn-ghost" onClick={toggleWatchlist}>
              {isWatched ? '★ Watching' : '☆ Watch Room'}
            </button>
          )}
          {isHost && isCompleted && (
            <button type="button" className="ipl-btn-gold" onClick={downloadPdfReport}>
              Download PDF Report
            </button>
          )}
          {isHost && !isCompleted && (
            <button type="button" className="ipl-btn-ghost" onClick={() => setEditingRoom((v) => !v)}>
              {editingRoom ? 'Cancel Edit' : 'Edit Room'}
            </button>
          )}
          <button type="button" className="ipl-btn-ghost" onClick={() => fetchRoomState()}>
            Sync Snapshot
          </button>
        </div>
      </div>

      {/* Host Edit Room Drawer */}
      {isHost && editingRoom && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await callHostEndpoint('', 'PUT', {
              title: editRoomTitle.trim(),
              description: editRoomDesc.trim() || undefined
            }, 'Room details updated.');
            if (ok) setEditingRoom(false);
          }}
          className="ipl-panel p-3 mb-3"
        >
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

      {/* Real-time Notifications */}
      {notice && (
        <div role={notice.type === 'danger' ? 'alert' : 'status'} className={`alert alert-${notice.type} py-2 px-3 small d-flex justify-content-between align-items-center`}>
          <span>{notice.text}</span>
          <button type="button" className="btn-close btn-sm" aria-label="Dismiss" onClick={() => setNotice(null)} />
        </div>
      )}

      <Row className="g-3">
        <Col lg="8">
          <div className="ipl-stage-card p-4 mb-3">
            {room.activeItem ? (
              <>
                <AuctionItemDisplay item={room.activeItem}>
                  <CountdownTimer timer={timer} />
                </AuctionItemDisplay>
                <BidPanel
                  item={room.activeItem}
                  myParticipant={myParticipant}
                  timer={timer}
                  isAuthenticated={isAuthenticated}
                  isCompleted={isCompleted}
                  busy={busy}
                  onPlaceBid={handlePlaceBid}
                />
                {!isCompleted && (
                  <AutoBidPanel
                    roomCode={roomCode}
                    item={room.activeItem}
                    myParticipant={myParticipant}
                  />
                )}
              </>
            ) : (
              <div className="py-5 text-center">
                <span className={`ipl-gavel-pill ${isCompleted ? 'ipl-gavel-unsold' : 'ipl-gavel-once'} mb-3 d-inline-block`}>
                  {isCompleted ? 'AUCTION COMPLETED' : 'WAITING FOR NEXT ITEM'}
                </span>
                <h3 className="ipl-display fw-bold text-white mb-2">
                  {isCompleted
                    ? 'All Bidding Has Ended'
                    : room.upcomingItems.length > 0
                      ? 'Ready on the Auction Block'
                      : 'No Items in Queue Yet'}
                </h3>
                <p className="mb-0 small" style={{ color: '#94A3B8' }}>
                  {isCompleted
                    ? 'Review winners and final prices in the Sold / Unsold tabs below.'
                    : isHost
                      ? 'Use Host Controls on the right or click "Go Live" on any upcoming item.'
                      : 'The host will put the next item live shortly.'}
                </p>
              </div>
            )}
          </div>

          <AuctionResults
            room={room}
            isHost={isHost}
            isCompleted={isCompleted}
            busy={busy}
            onSelectItem={(itemId) => callHostEndpoint(`/items/${itemId}/select`, 'POST', null, (d) => `${d.name} is now LIVE!`)}
            onUpdateItem={(itemId, payload) => callHostEndpoint(`/items/${itemId}`, 'PUT', payload, 'Item updated.')}
            onRemoveItem={(itemId) => callHostEndpoint(`/items/${itemId}`, 'DELETE', null, 'Item removed.')}
          />
        </Col>

        <Col lg="4">
          {isHost && !isCompleted && (
            <HostControls
              room={room}
              timer={timer}
              hostToken={hostToken}
              setHostToken={setHostToken}
              busy={busy}
              onStartNext={() => callHostEndpoint('/next-item', 'POST', null, (d) => `${d.name} is now LIVE!`)}
              onStartTimer={() => callHostEndpoint('/timer/start', 'POST', null, 'Countdown timer started (30s).')}
              onPauseTimer={() => callHostEndpoint('/timer/pause', 'POST', null, 'Countdown timer paused.')}
              onResumeTimer={() => callHostEndpoint('/timer/resume', 'POST', null, 'Countdown timer resumed.')}
              onEndItem={() => callHostEndpoint('/hammer', 'POST', null, (d) => (
                d.status === 'SOLD'
                  ? `${d.name} SOLD to ${d.winnerParticipantName} for ${formatMoney(d.soldPrice)}!`
                  : `${d.name} went UNSOLD.`
              ))}
              onCloseRoom={() => callHostEndpoint('/close', 'POST', null, 'Auction room closed.')}
              onAddItem={(payload) => callHostEndpoint('/items', 'POST', payload, (d) => `Added '${d.name}' to the queue.`)}
            />
          )}

          {/* Participants Panel */}
          <div className="ipl-panel p-3 mb-3">
            <h5 className="ipl-display fw-bold mb-2 pb-2" style={{ color: '#FFD700', borderBottom: '1px solid #243356', fontSize: '1.15rem' }}>
              Participants ({room.participants.length})
            </h5>
            <div className="d-flex flex-column gap-2">
              {room.participants.map((p) => {
                const isMe = p.id === room.currentUserParticipantId;
                const isLeading = room.activeItem?.leadingParticipantId === p.id;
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

          <BidHistory bids={room.recentBids} />
          <LiveChatPanel roomCode={roomCode} isHost={isHost} />
        </Col>
      </Row>
    </Container>
  );
};

export default LiveAuctionRoom;
