import React, { useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Container, Navbar, NavbarToggler, Nav, NavItem } from 'reactstrap';
import { SocketContext } from '../../contexts/SocketContextProvider';

const TopNavbar = ({ searchQuery = '', setSearchQuery }) => {
  const { isConnected } = useContext(SocketContext);
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const toggle = () => setIsOpen((prev) => !prev);
  const closeMenu = () => setIsOpen(false);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    navigate('/');
    closeMenu();
  };

  return (
    <div className="ipl-navbar-wrap">
      <Container className="px-3">
        <Navbar dark expand="lg" className="py-2 px-0">
          <div className="d-flex align-items-center gap-3">
            <Link to="/" className="ipl-brand" onClick={closeMenu}>
              <span className="ipl-brand-crest" aria-hidden="true">AB</span>
              <div>
                <h3 className="ipl-brand-title">AURA <span>BID</span></h3>
                <span className="ipl-brand-sub">Multi-Room Live Auctions</span>
              </div>
            </Link>
            <span className="ipl-live-pill d-none d-sm-inline-flex">
              <span
                className="ipl-live-dot"
                style={{
                  background: isConnected ? '#10B981' : '#64748B',
                  animation: isConnected ? undefined : 'none'
                }}
              />
              {isConnected ? 'STOMP Live' : 'Offline'}
            </span>
          </div>

          <NavbarToggler onClick={toggle} style={{ borderColor: '#243356' }} aria-label="Toggle navigation" />
          <div className={`collapse navbar-collapse ${isOpen ? 'show' : ''}`}>
            <Nav className="ms-auto align-items-lg-center gap-2 mt-3 mt-lg-0" navbar>
              <form className="d-flex me-lg-2" onSubmit={handleSearchSubmit}>
                <input
                  className="form-control ipl-search-input"
                  type="search"
                  placeholder="Search rooms or code..."
                  aria-label="Search auction rooms"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery && setSearchQuery(e.target.value)}
                  autoComplete="off"
                />
              </form>

              <NavItem>
                <Link className="ipl-nav-link d-inline-block" to="/" onClick={closeMenu}>
                  Rooms
                </Link>
              </NavItem>
              <NavItem>
                <Link className="ipl-nav-link d-inline-block" to="/myauction" onClick={closeMenu}>
                  My Rooms
                </Link>
              </NavItem>
              <NavItem>
                <Link className="ipl-nav-link d-inline-block" to="/newauction" onClick={closeMenu}>
                  Create Room
                </Link>
              </NavItem>
              <NavItem>
                <Link
                  className="ipl-nav-link d-inline-block"
                  to="/demo/ipl"
                  onClick={closeMenu}
                  style={{
                    color: '#FFD700',
                    border: '1px solid rgba(255, 215, 0, 0.45)',
                    borderRadius: '0.35rem',
                    padding: '0.35rem 0.7rem'
                  }}
                >
                  IPL Demo
                </Link>
              </NavItem>
            </Nav>
          </div>
        </Navbar>
      </Container>
    </div>
  );
};

export default TopNavbar;
