import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../../contexts/UserContextProvider';

const CreateAd = () => {
  const { authFetch } = useContext(UserContext);
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Cricket');
  const [defaultBudget, setDefaultBudget] = useState('100.00');
  const [roomCode, setRoomCode] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [invitationCode, setInvitationCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [createdRoom, setCreatedRoom] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setFieldErrors({});

    const budgetNum = Number(defaultBudget);
    if (!Number.isFinite(budgetNum) || budgetNum <= 0) {
      setFieldErrors({ defaultBudgetPerParticipant: 'Budget must be greater than 0' });
      return;
    }

    setSubmitting(true);
    try {
      const response = await authFetch('/api/auctions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          category: category.trim() || 'General',
          defaultBudgetPerParticipant: budgetNum,
          roomCode: roomCode.trim() || undefined,
          isPrivate,
          invitationCode: isPrivate && invitationCode.trim() ? invitationCode.trim() : undefined
        })
      });

      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setFieldErrors(body.fieldErrors || {});
        throw new Error(body.message || `Failed to create room (HTTP ${response.status})`);
      }

      try {
        sessionStorage.setItem(`aurabid_host_${body.roomCode}`, body.hostToken);
      } catch {
        // Ignore storage errors
      }
      setCreatedRoom(body);
    } catch (err) {
      setErrorMsg(err.message || 'Could not create auction room.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdRoom) {
    return (
      <Container className="my-5 px-3">
        <Row className="justify-content-center">
          <Col lg="6" md="8">
            <div className="ipl-stage-card p-4 p-md-5">
              <span className="ipl-badge-india mb-2 d-inline-block">Room Created</span>
              <h1 className="ipl-player-name" style={{ fontSize: '2.1rem' }}>{createdRoom.title}</h1>
              <p style={{ color: '#A3B3CE', fontSize: '0.9rem' }}>
                Save your secure credentials below. They are hashed in the database and only shown once.
              </p>
              <hr className="ipl-divider my-3" />

              <div className="p-3 rounded mb-3" style={{ background: 'rgba(6, 11, 26, 0.85)', border: '1px solid #243356' }}>
                <div className="mb-2">
                  <span className="ipl-stat-label">Room Code</span>
                  <div className="fw-bold" style={{ color: '#FFD700', fontSize: '1.25rem' }}>{createdRoom.roomCode}</div>
                </div>
                <div className="mb-2">
                  <span className="ipl-stat-label">Host Token (X-Host-Token)</span>
                  <code className="d-block small text-break" style={{ color: '#6EE7B7' }}>{createdRoom.hostToken}</code>
                </div>
                {createdRoom.isPrivate && createdRoom.invitationCode && (
                  <div>
                    <span className="ipl-stat-label">Private Invitation Code</span>
                    <div className="fw-bold" style={{ color: '#38BDF8', fontSize: '1.15rem' }}>{createdRoom.invitationCode}</div>
                  </div>
                )}
              </div>

              <div className="d-flex gap-2 justify-content-end flex-wrap">
                <Link to="/host/dashboard" className="ipl-btn-ghost text-decoration-none">Host Dashboard</Link>
                <button
                  type="button"
                  className="ipl-btn-gold"
                  onClick={() => navigate(`/room/${encodeURIComponent(createdRoom.roomCode)}`)}
                >
                  Open Room Now →
                </button>
              </div>
            </div>
          </Col>
        </Row>
      </Container>
    );
  }

  return (
    <Container className="my-4 px-3">
      <Row className="justify-content-center">
        <Col lg="6" md="8">
          <div className="ipl-stage-card p-4 p-md-5">
            <span className="ipl-badge-role mb-2">Auctioneer / Host</span>
            <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>Create Auction Room</h1>
            <p className="mt-1 mb-0" style={{ color: '#A3B3CE', fontSize: '0.9rem' }}>
              Configure a public or private invite-only auction room. Only you (or an ADMIN) can manage it.
            </p>
            <hr className="ipl-divider my-4" />

            {errorMsg && <div className="alert alert-danger py-2 small">{errorMsg}</div>}

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="ipl-label" htmlFor="room-title">Room Title</label>
                <input
                  id="room-title"
                  type="text"
                  className={`form-control ipl-input ${fieldErrors.title ? 'is-invalid' : ''}`}
                  placeholder="e.g. Weekend Cricket Draft"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
                {fieldErrors.title && <div className="invalid-feedback">{fieldErrors.title}</div>}
              </div>

              <div className="mb-3">
                <label className="ipl-label" htmlFor="room-desc">Description (optional)</label>
                <textarea
                  id="room-desc"
                  rows="2"
                  className={`form-control ipl-input ${fieldErrors.description ? 'is-invalid' : ''}`}
                  placeholder="Rules, schedule, or notes for participants..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                {fieldErrors.description && <div className="invalid-feedback">{fieldErrors.description}</div>}
              </div>

              <div className="mb-3">
                <label className="ipl-label" htmlFor="room-cat">Category</label>
                <input
                  id="room-cat"
                  type="text"
                  className="form-control ipl-input"
                  placeholder="Cricket, Art, Collectibles, Tech..."
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>

              <Row className="g-3 mb-3">
                <Col sm="6">
                  <label className="ipl-label" htmlFor="room-budget">Default Budget / Participant</label>
                  <input
                    id="room-budget"
                    type="number"
                    step="0.01"
                    min="0.01"
                    className={`form-control ipl-input ipl-tabular ${fieldErrors.defaultBudgetPerParticipant ? 'is-invalid' : ''}`}
                    value={defaultBudget}
                    onChange={(e) => setDefaultBudget(e.target.value)}
                    required
                  />
                  {fieldErrors.defaultBudgetPerParticipant && (
                    <div className="invalid-feedback">{fieldErrors.defaultBudgetPerParticipant}</div>
                  )}
                </Col>
                <Col sm="6">
                  <label className="ipl-label" htmlFor="room-code">Custom Code (optional)</label>
                  <input
                    id="room-code"
                    type="text"
                    className={`form-control ipl-input text-uppercase ${fieldErrors.roomCode ? 'is-invalid' : ''}`}
                    placeholder="Auto-generated"
                    maxLength={32}
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value)}
                  />
                  {fieldErrors.roomCode && <div className="invalid-feedback">{fieldErrors.roomCode}</div>}
                </Col>
              </Row>

              <div className="form-check form-switch mb-3">
                <input
                  id="room-private"
                  type="checkbox"
                  className="form-check-input"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                />
                <label className="form-check-label" htmlFor="room-private" style={{ color: '#CBD5E1' }}>
                  Private room (require invitation code to view &amp; join)
                </label>
              </div>

              {isPrivate && (
                <div className="mb-4">
                  <label className="ipl-label" htmlFor="room-invite">Custom Invitation Code (optional)</label>
                  <input
                    id="room-invite"
                    type="text"
                    className="form-control ipl-input text-uppercase"
                    placeholder="Leave blank to auto-generate"
                    maxLength={32}
                    value={invitationCode}
                    onChange={(e) => setInvitationCode(e.target.value)}
                  />
                </div>
              )}

              <div className="d-flex justify-content-end gap-2 mt-4">
                <button type="button" className="ipl-btn-ghost" onClick={() => navigate('/host/dashboard')}>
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
