import React, { useContext, useEffect, useState } from 'react';
import { UserContext } from '../../contexts/UserContextProvider';

const AutoBidPanel = ({ roomCode, item, myParticipant }) => {
  const { authFetch } = useContext(UserContext);
  const [maxAmount, setMaxAmount] = useState('');
  const [incrementAmount, setIncrementAmount] = useState('1.00');
  const [activeCfg, setActiveCfg] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!item || !myParticipant) {
      setActiveCfg(null);
      setMaxAmount('');
      setIncrementAmount('1.00');
      return undefined;
    }
    let cancelled = false;
    authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/items/${item.id}/auto-bid`)
      .then((res) => (res.status === 200 ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        setActiveCfg(data);
        if (data) {
          setMaxAmount(String(data.maxAmount));
          setIncrementAmount(String(data.incrementAmount));
        } else {
          setMaxAmount('');
          setIncrementAmount('1.00');
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [roomCode, item, myParticipant, authFetch]);

  if (!item || !myParticipant) return null;

  const saveRule = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const res = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/items/${item.id}/auto-bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maxAmount: Number(maxAmount),
          incrementAmount: Number(incrementAmount)
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not enable auto-bid');
      setActiveCfg(data);
      setMsg('Auto-bid active (your max limit is private).');
    } catch (error) {
      setErr(error.message);
    }
  };

  const disableRule = async () => {
    setMsg('');
    setErr('');
    const res = await authFetch(`/api/auctions/${encodeURIComponent(roomCode)}/items/${item.id}/auto-bid`, {
      method: 'DELETE'
    });
    if (res.ok) {
      setActiveCfg(null);
      setMsg('Auto-bid disabled.');
    }
  };

  return (
    <div className="p-3 rounded-3 mt-3" style={{ background: 'rgba(6, 11, 26, 0.55)', border: '1px solid #243356' }}>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <span className="ipl-label mb-0">Proxy Auto-Bid (Private)</span>
        {activeCfg?.active && <span className="badge bg-info text-dark">ACTIVE</span>}
      </div>
      <form onSubmit={saveRule} className="d-flex flex-wrap gap-2 align-items-end">
        <input
          type="number"
          step="0.01"
          min="0.01"
          className="form-control form-control-sm ipl-input"
          style={{ maxWidth: '150px' }}
          placeholder="Max limit"
          value={maxAmount}
          onChange={(e) => setMaxAmount(e.target.value)}
          required
        />
        <input
          type="number"
          step="0.01"
          min="0.01"
          className="form-control form-control-sm ipl-input"
          style={{ maxWidth: '120px' }}
          placeholder="Increment"
          value={incrementAmount}
          onChange={(e) => setIncrementAmount(e.target.value)}
          required
        />
        <button type="submit" className="ipl-btn-ghost">
          {activeCfg?.active ? 'Update' : 'Enable Auto-Bid'}
        </button>
        {activeCfg?.active && (
          <button type="button" className="btn btn-outline-warning btn-sm" onClick={disableRule}>
            Disable
          </button>
        )}
      </form>
      {msg && <div className="small text-success mt-1">{msg}</div>}
      {err && <div className="small text-danger mt-1">{err}</div>}
    </div>
  );
};

export default AutoBidPanel;
