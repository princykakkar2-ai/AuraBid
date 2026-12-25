import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container, Row, Col } from 'reactstrap';
import { AuctionContext } from '../../contexts/AuctionContextProvider';
import { ROLES } from '../../data/iplData';

const AddPlayer = () => {
  const { addPlayer, selectPlayerForStage } = useContext(AuctionContext);
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [country, setCountry] = useState('India');
  const [role, setRole] = useState('Batter');
  const [basePrice, setBasePrice] = useState('100');
  const [matches, setMatches] = useState('45');
  const [strikeRate, setStrikeRate] = useState('142.5');
  const [economy, setEconomy] = useState('');
  const [jersey, setJersey] = useState('');
  const [description, setDescription] = useState('');
  const [sendToStage, setSendToStage] = useState(true);

  const handleSubmit = (e) => {
    e.preventDefault();
    const created = addPlayer({
      name,
      country,
      role,
      basePrice,
      matches,
      strikeRate,
      economy,
      jersey,
      description
    });
    if (sendToStage && created) {
      selectPlayerForStage(created.id);
    }
    navigate('/demo/ipl');
  };

  return (
    <Container className="my-4 px-3">
      <Row className="justify-content-center">
        <Col lg="7" md="9">
          <div className="ipl-stage-card p-4 p-md-5">
            <span className="ipl-badge-role mb-2">Draft Registration</span>
            <h1 className="ipl-player-name" style={{ fontSize: '2.3rem' }}>
              Register New Player
            </h1>
            <p className="mt-1 mb-0" style={{ color: '#A3B3CE', fontSize: '0.9rem' }}>
              Add a domestic or overseas cricketer directly into the local simulation pool.
            </p>
            <hr className="ipl-divider my-4" />

            <form onSubmit={handleSubmit}>
              <Row className="g-3">
                <Col md="8">
                  <label className="ipl-label">Player Full Name</label>
                  <input
                    type="text"
                    className="form-control ipl-input"
                    placeholder="e.g. Glenn Maxwell"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </Col>
                <Col md="4">
                  <label className="ipl-label">Jersey #</label>
                  <input
                    type="number"
                    className="form-control ipl-input ipl-tabular"
                    placeholder="e.g. 32"
                    value={jersey}
                    onChange={(e) => setJersey(e.target.value)}
                  />
                </Col>

                <Col md="6">
                  <label className="ipl-label">Country (non-India = Overseas badge)</label>
                  <input
                    type="text"
                    className="form-control ipl-input"
                    placeholder="India, Australia, England..."
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    required
                  />
                </Col>
                <Col md="6">
                  <label className="ipl-label">Role</label>
                  <select
                    className="form-select ipl-input"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r} style={{ background: '#0A1128' }}>
                        {r}
                      </option>
                    ))}
                  </select>
                </Col>

                <Col md="4">
                  <label className="ipl-label">Base Price (₹ Lakhs)</label>
                  <input
                    type="number"
                    min="20"
                    className="form-control ipl-input ipl-tabular"
                    placeholder="200 = ₹2 Cr"
                    value={basePrice}
                    onChange={(e) => setBasePrice(e.target.value)}
                    required
                  />
                </Col>
                <Col md="4">
                  <label className="ipl-label">T20 Matches</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control ipl-input ipl-tabular"
                    value={matches}
                    onChange={(e) => setMatches(e.target.value)}
                  />
                </Col>
                <Col md="2">
                  <label className="ipl-label">Strike Rate</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control ipl-input ipl-tabular"
                    placeholder="145.0"
                    value={strikeRate}
                    onChange={(e) => setStrikeRate(e.target.value)}
                  />
                </Col>
                <Col md="2">
                  <label className="ipl-label">Economy</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-control ipl-input ipl-tabular"
                    placeholder="7.80"
                    value={economy}
                    onChange={(e) => setEconomy(e.target.value)}
                  />
                </Col>

                <Col xs="12">
                  <label className="ipl-label">Scouting Report</label>
                  <input
                    type="text"
                    className="form-control ipl-input"
                    placeholder="Key strengths, powerplay/death overs role, captaincy value..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </Col>

                <Col xs="12">
                  <label className="d-inline-flex align-items-center gap-2" style={{ color: '#A3B3CE', cursor: 'pointer', fontSize: '0.88rem' }}>
                    <input
                      type="checkbox"
                      checked={sendToStage}
                      onChange={(e) => setSendToStage(e.target.checked)}
                    />
                    Send player straight to the Center Stage spotlight
                  </label>
                </Col>
              </Row>

              <div className="d-flex justify-content-end gap-2 mt-4">
                <button type="button" className="ipl-btn-ghost" onClick={() => navigate('/demo/ipl')}>
                  Cancel
                </button>
                <button type="submit" className="ipl-btn-gold px-4">
                  Enter Auction Pool
                </button>
              </div>
            </form>
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default AddPlayer;
