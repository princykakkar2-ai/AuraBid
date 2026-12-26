import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';

const recordRoomVisit = (room) => {
  try {
    const existing = JSON.parse(localStorage.getItem('aurabid_my_rooms') || '[]');
    const filtered = Array.isArray(existing)
      ? existing.filter((r) => r.roomCode !== room.roomCode)
      : [];
    filtered.unshift({
      roomCode: room.roomCode,
      title: room.title,
      role: 'HOST',
      updatedAt: Date.now()
    });
    localStorage.setItem('aurabid_my_rooms', JSON.stringify(filtered.slice(0, 20)));
  } catch {
    // Ignore storage errors
  }
};

const CreateAd = () => {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [defaultBudget, setDefaultBudget] = useState('100.00');
  const [roomCode, setRoomCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const budgetNum = Number(defaultBudget);
    if (!Number.isFinite(budgetNum) || budgetNum <= 0) {
      setErrorMsg('Default budget per participant must be greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/auctions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          defaultBudgetPerParticipant: budgetNum,
          roomCode: roomCode.trim() || undefined
        })
      });

      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.message || `Failed to create room (HTTP ${response.status})`);
      }

      try {
        localStorage.setItem(`aurabid_host_${body.roomCode}`, body.hostToken);
      } catch {
        // Ignore storage errors
      }
      recordRoomVisit(body);
      navigate(`/room/${encodeURIComponent(body.roomCode)}`);
    } catch (err) {
      setErrorMsg(err.message || 'Could not create auction room.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container className="my-4 px-3">
      <Row className="justify-content-center">
        <Col lg="6" md="8">
          <div className="ipl-stage-card p-4 p-md-5">
            <span className="ipl-badge-role mb-2">Auctioneer / Host</span>
            <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>
              Create Auction Room
            </h1>
            <p className="mt-1 mb-0" style={{ color: '#A3B3CE', fontSize: '0.9rem' }}>
              You will receive a unique room code and a host token saved locally to manage items,
              go live, and hammer bids.
            </p>
            <hr className="ipl-divider my-4" />

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="ipl-label">Room Title</label>
                <input
                  type="text"
                  className="form-control ipl-input"
                  placeholder="e.g. Weekend Cricket Draft"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="ipl-label">Default Budget per Participant</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="form-control ipl-input ipl-tabular"
                  placeholder="100.00"
                  value={defaultBudget}
                  onChange={(e) => setDefaultBudget(e.target.value)}
                  required
                />
              </div>

              <div className="mb-4">
                <label className="ipl-label">Custom Room Code (optional)</label>
                <input
                  type="text"
                  className="form-control ipl-input text-uppercase"
                  placeholder="Leave blank to auto-generate (e.g. DRAFT-26)"
                  maxLength={32}
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                />
              </div>

              {errorMsg && <p className="ipl-alert-error mb-3">{errorMsg}</p>}

              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="ipl-btn-ghost" onClick={() => navigate('/')}>
                  Cancel
                </button>
                <button type="submit" className="ipl-btn-gold px-4" disabled={submitting}>
                  {submitting ? 'Creating Room...' : 'Create Room'}
                </button>
              </div>
            </form>
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default CreateAd;
