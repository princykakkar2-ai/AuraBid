import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { UserContext } from '../../contexts/UserContextProvider';

const CreateAd = () => {
  const { user } = useContext(UserContext);
  const navigate = useNavigate();

  const [itemName, setItemName] = useState('');
  const [description, setDescription] = useState('');
  const [itemImage, setItemImage] = useState('');
  const [initialPrice, setInitialPrice] = useState('');
  const [stopDate, setStopDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const stopMs = stopDate ? new Date(stopDate).getTime() : Date.now() + 7 * 24 * 60 * 60 * 1000;
    const payload = {
      item_name: itemName.trim(),
      description: description.trim(),
      owner_id: Number(user?.id || 0),
      item_image: itemImage.trim(),
      initial_price: Math.max(1, Math.round(Number(initialPrice) || 0)),
      start_date: Date.now(),
      stop_date: stopMs
    };

    setSubmitting(true);
    try {
      const response = await fetch('/api/auctions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error('Could not create auction. Verify backend server and login session.');
      }

      navigate('/');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create auction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container className="my-4 px-3">
      <Row className="justify-content-center">
        <Col lg="7" md="9">
          <div className="ipl-stage-card p-4 p-md-5">
            <span className="ipl-badge-role mb-2">New Listing</span>
            <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>
              Create Auction
            </h1>
            <p className="mt-1 mb-0" style={{ color: '#A3B3CE', fontSize: '0.9rem' }}>
              List an item in the Aurabid PostgreSQL marketplace.
            </p>
            <hr className="ipl-divider my-4" />

            <form onSubmit={handleSubmit}>
              <Row className="g-3">
                <Col xs="12">
                  <label className="ipl-label">Item Name</label>
                  <input
                    type="text"
                    className="form-control ipl-input"
                    placeholder="e.g. Vintage Acoustic Guitar"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    required
                  />
                </Col>
                <Col xs="12">
                  <label className="ipl-label">Description</label>
                  <textarea
                    rows="3"
                    className="form-control ipl-input"
                    placeholder="Condition, dimensions, notable details..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                  />
                </Col>
                <Col xs="12">
                  <label className="ipl-label">Image URL</label>
                  <input
                    type="url"
                    className="form-control ipl-input"
                    placeholder="https://example.com/item.jpg"
                    value={itemImage}
                    onChange={(e) => setItemImage(e.target.value)}
                  />
                </Col>
                <Col md="6">
                  <label className="ipl-label">Initial Price</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control ipl-input ipl-tabular"
                    placeholder="100"
                    value={initialPrice}
                    onChange={(e) => setInitialPrice(e.target.value)}
                    required
                  />
                </Col>
                <Col md="6">
                  <label className="ipl-label">End Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    className="form-control ipl-input"
                    value={stopDate}
                    onChange={(e) => setStopDate(e.target.value)}
                    required
                  />
                </Col>
              </Row>

              {errorMsg && <p className="ipl-alert-error mt-3 mb-0">{errorMsg}</p>}

              <div className="d-flex justify-content-end gap-2 mt-4">
                <button type="button" className="ipl-btn-ghost" onClick={() => navigate('/')}>
                  Cancel
                </button>
                <button type="submit" className="ipl-btn-gold px-4" disabled={submitting}>
                  {submitting ? 'Publishing...' : 'Publish Auction'}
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
