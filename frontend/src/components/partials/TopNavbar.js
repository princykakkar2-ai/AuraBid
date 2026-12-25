import React, { useState, useContext } from 'react';
import { Link } from 'react-router-dom';
import { Container, Collapse, Navbar, NavbarToggler, Nav, NavItem } from 'reactstrap';
import { UserContext } from '../../contexts/UserContextProvider';
import { AuctionContext } from '../../contexts/AuctionContextProvider';
import { SocketContext } from '../../contexts/SocketContextProvider';

const TopNavbar = () => {
  const { user, persistUser } = useContext(UserContext);
  const { ticker, searchQuery, setSearchQuery, activeTeam } = useContext(AuctionContext);
  const { isConnected } = useContext(SocketContext);

  const [isOpen, setIsOpen] = useState(false);
  const toggle = () => setIsOpen(!isOpen);

  const logoutUser = () => {
    persistUser(null);
  };

  // Duplicate ticker list so CSS marquee loops seamlessly
  const tickerLoop = [...ticker, ...ticker];

  return (
    <div className="ipl-navbar-wrap">
      <Container className="px-3">
        <Navbar dark expand="lg" className="py-2 px-0">
          <div className="d-flex align-items-center gap-3">
            <Link to="/" className="ipl-brand">
              <span className="ipl-brand-crest" aria-hidden="true">CA</span>
              <div>
                <h3 className="ipl-brand-title">CODE <span>AURA</span></h3>
                <span className="ipl-brand-sub">IPL Mega Auction</span>
              </div>
            </Link>
            <span className="ipl-live-pill d-none d-sm-inline-flex">
              <span className="ipl-live-dot" />
              {isConnected ? 'On Air' : 'Offline'}
            </span>
          </div>

          <NavbarToggler onClick={toggle} style={{ borderColor: '#243356' }} />
          <Collapse isOpen={isOpen} navbar>
            <Nav className="ms-auto align-items-lg-center gap-2 mt-3 mt-lg-0" navbar>
              <form className="d-flex me-lg-2" onSubmit={(e) => e.preventDefault()}>
                <input
                  className="form-control ipl-search-input"
                  type="search"
                  placeholder="Search player, country, role..."
                  aria-label="Search players"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoComplete="off"
                />
              </form>

              <NavItem>
                <Link className="ipl-nav-link d-inline-block" to="/">Arena</Link>
              </NavItem>
              <NavItem>
                <Link className="ipl-nav-link d-inline-block" to="/myauction">
                  {activeTeam ? `${activeTeam.shortName} Squad` : 'My Squad'}
                </Link>
              </NavItem>
              <NavItem>
                <Link className="ipl-nav-link d-inline-block" to="/newauction">Add Player</Link>
              </NavItem>

              {!user ? (
                <NavItem>
                  <Link className="ipl-nav-link ipl-nav-cta d-inline-block" to="/user-login">Sign In</Link>
                </NavItem>
              ) : (
                <div className="d-flex align-items-center gap-2">
                  <span
                    className="px-2 py-1 rounded ipl-display"
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      color: '#FFD700',
                      background: 'rgba(255, 215, 0, 0.12)',
                      border: '1px solid rgba(255, 215, 0, 0.35)'
                    }}
                  >
                    {user.name}
                  </span>
                  <NavItem>
                    <Link className="ipl-nav-link d-inline-block" onClick={logoutUser} to="/">Logout</Link>
                  </NavItem>
                </div>
              )}
            </Nav>
          </Collapse>
        </Navbar>
      </Container>

      {/* Scrolling Live Bid Ticker */}
      <div className="ipl-ticker-bar">
        <div className="ipl-ticker-label">LIVE TICKER</div>
        <div className="ipl-ticker-viewport">
          <div className="ipl-ticker-track">
            {tickerLoop.map((item, idx) => (
              <span className="ipl-ticker-item" key={`${item.id}-${idx}`}>
                <span
                  style={{
                    color:
                      item.type === 'SOLD'
                        ? '#10B981'
                        : item.type === 'UNSOLD'
                          ? '#94A3B8'
                          : item.type === 'BID'
                            ? '#FFD700'
                            : '#38BDF8'
                  }}
                >
                  ●
                </span>
                {item.text}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TopNavbar;
