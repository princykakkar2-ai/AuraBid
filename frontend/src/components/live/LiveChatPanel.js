import React, { useContext, useEffect, useState } from 'react';
import { SocketContext } from '../../contexts/SocketContextProvider';
import { UserContext } from '../../contexts/UserContextProvider';

const LiveChatPanel = ({ roomCode, isHost }) => {
  const { subscribeRoom } = useContext(SocketContext);
  const { isAuthenticated, authFetch, token, hasRole } = useContext(UserContext);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    fetch(`/api/auctions/${encodeURIComponent(roomCode)}/chat`, { headers, signal: controller.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setMessages(Array.isArray(data) ? data : []))
      .catch(() => {});
    return () => controller.abort();
  }, [roomCode, token]);

  useEffect(() => {
    return subscribeRoom(`${roomCode}/chat`, (msg) => {
      if (!msg || !msg.id) return;
      setMessages((prev) => {
        const exists = prev.some((m) => m.id === msg.id);
        return exists ? prev.map((m) => (m.id === msg.id ? msg : m)) : [...prev, msg];
      });
    });
  }, [roomCode, subscribeRoom]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setError('');
    setSending(true);
    try {
      const res = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not send message');
      setText('');
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]));
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const reportMessage = async (id) => {
    setError('');
    try {
      const res = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/chat/${id}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Flagged by room user' })
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Could not report message');
      }
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, reported: true } : m)));
    } catch (err) {
      setError(err.message || 'Could not report message');
    }
  };

  const removeMessage = async (id) => {
    setError('');
    try {
      const res = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/chat/${id}`, {
        method: 'DELETE'
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Could not remove message');
      }
      const updated = await res.json();
      setMessages((prev) => prev.map((m) => (m.id === id ? updated : m)));
    } catch (err) {
      setError(err.message || 'Could not remove message');
    }
  };

  const canModerate = isHost || hasRole('ADMIN');

  return (
    <div className="ipl-panel p-3 mt-3">
      <h5 className="ipl-display fw-bold mb-2 pb-2" style={{ color: '#FFD700', borderBottom: '1px solid #243356', fontSize: '1.1rem' }}>
        Live Room Chat
      </h5>
      <div className="d-flex flex-column gap-2 mb-2" style={{ maxHeight: '220px', overflowY: 'auto' }}>
        {messages.length === 0 ? (
          <p className="text-center small py-3 mb-0" style={{ color: '#6C7FA0' }}>No chat messages yet.</p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="p-2 rounded" style={{ background: 'rgba(6, 11, 26, 0.55)', border: '1px solid #243356' }}>
              <div className="d-flex justify-content-between align-items-center gap-2">
                <strong className="small text-white">{m.senderName}</strong>
                <div className="d-flex align-items-center gap-2">
                  <span style={{ color: '#6C7FA0', fontSize: '0.68rem' }}>
                    {m.createdAt ? new Date(m.createdAt).toLocaleTimeString() : ''}
                  </span>
                  {isAuthenticated && !m.removed && (
                    <>
                      <button type="button" className="btn btn-link btn-sm p-0 text-warning" style={{ fontSize: '0.68rem' }} onClick={() => reportMessage(m.id)}>
                        {m.reported ? 'Reported' : 'Report'}
                      </button>
                      {canModerate && (
                        <button type="button" className="btn btn-link btn-sm p-0 text-danger" style={{ fontSize: '0.68rem' }} onClick={() => removeMessage(m.id)}>
                          Remove
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
              <div className={`small mt-1 ${m.removed ? 'fst-italic text-secondary' : ''}`} style={{ color: m.removed ? undefined : '#CBD5E1' }}>
                {m.content}
              </div>
            </div>
          ))
        )}
      </div>

      {error && <div className="text-danger small mb-2">{error}</div>}

      {isAuthenticated ? (
        <form onSubmit={sendMessage} className="d-flex gap-2">
          <input
            type="text"
            className="form-control form-control-sm ipl-input"
            placeholder="Say something..."
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            required
          />
          <button type="submit" className="ipl-btn-gold" disabled={sending}>Send</button>
        </form>
      ) : (
        <div className="small text-center" style={{ color: '#6C7FA0' }}>Sign in to join the conversation.</div>
      )}
    </div>
  );
};

export default LiveChatPanel;
