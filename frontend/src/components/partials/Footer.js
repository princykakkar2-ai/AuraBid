import React from 'react';
import { Container, Row } from 'reactstrap';

const Footer = () => {
  return (
    <Container className="footer" fluid>
      <Container>
        <Row>
          <div className="mx-auto">
            <p
              className="mb-1 ipl-display fw-bold"
              style={{ color: '#FFD700', letterSpacing: '0.14em', fontSize: '0.95rem' }}
            >
              &copy; {new Date().getFullYear()} CODE AURA &middot; IPL MEGA AUCTION SIMULATOR
            </p>
            <p className="mb-0" style={{ color: '#6C7FA0', fontSize: '0.76rem', letterSpacing: '0.05em' }}>
              ₹100 Cr Purse &middot; 25-Player Squad Cap &middot; 8 Overseas Slots &middot; 10s Anti-Snipe Gavel
            </p>
          </div>
        </Row>
      </Container>
    </Container>
  );
};

export default Footer;
