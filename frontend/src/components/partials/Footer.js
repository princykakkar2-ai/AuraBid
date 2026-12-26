import React, { useContext } from 'react';
import { Container, Row } from 'reactstrap';
import { useLocation } from 'react-router-dom';
import { SocketContext } from '../../contexts/SocketContextProvider';

const Footer = () => {
  const { isConnected } = useContext(SocketContext);
  const location = useLocation();
  const isIplDemo = location.pathname.startsWith('/demo/ipl');

  return (
    <Container className="footer" fluid>
      <Container>
        <Row>
          <div className="mx-auto">
            <p
              className="mb-1 ipl-display fw-bold"
              style={{ color: '#FFD700', letterSpacing: '0.14em', fontSize: '0.95rem' }}
            >
              &copy; {new Date().getFullYear()} AURABID &middot;{' '}
              {isIplDemo ? 'IPL MEGA AUCTION DEMO (LOCAL SIMULATION)' : 'MULTI-ROOM LIVE AUCTION PLATFORM'}
            </p>
            <p className="mb-0" style={{ color: '#6C7FA0', fontSize: '0.76rem', letterSpacing: '0.05em' }}>
              {isIplDemo
                ? '₹100 Cr Purse · 25-Player Squad Cap · 8 Overseas Slots · 10s Anti-Snipe Gavel'
                : `Spring Boot + H2 In-Memory + STOMP WebSocket (${isConnected ? 'Connected' : 'Standby'}) · H2 Console: /h2-console`}
            </p>
          </div>
        </Row>
      </Container>
    </Container>
  );
};

export default Footer;
