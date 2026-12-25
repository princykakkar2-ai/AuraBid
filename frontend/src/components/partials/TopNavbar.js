import React, { useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Container, Navbar, NavbarToggler, Nav, NavItem } from 'reactstrap';
import { UserContext } from '../../contexts/UserContextProvider';
import { SocketContext } from '../../contexts/SocketContextProvider';

const TopNavbar = ({ searchQuery = '', setSearchQuery }) => {
  const { user, signOut } = useContext(UserContext);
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

  const handleLogout = async () => {
    await signOut();
    closeMenu();
    navigate('/');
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
                <span className="ipl-brand-sub">Live Auction Platform</span>
              </div>
            </Link>
            <span className="ipl-live-pill d-none d-sm-inline-flex">
              <span
                className="ipl-live-dot"
                style={{ background: isConnected ? '#10B981' : '#64748B', animation: isConnected ? undefined : 'none' }}
              />
              {isConnected ? 'Live' : 'Offline'}
            </span>
          </div>

          <NavbarToggler onClick={toggle} style={{ borderColor: '#243356' }} aria-label="Toggle navigation" />
          {/* Native Bootstrap 5 collapse avoids reactstrap Collapse / react-transition-group findDOMNode removal in React 19 */}
          <div className={`collapse navbar-collapse ${isOpen ? 'show' : ''}`}>
            <Nav className="ms-auto align-items-lg-center gap-2 mt-3 mt-lg-0" navbar>
              <form className="d-flex me-lg-2" onSubmit={handleSearchSubmit}>
                <input
                  className="form-control ipl-search-input"
                  type="search"
                  placeholder="Search auctions..."
                  aria-label="Search auctions"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery && setSearchQuery(e.target.value)}
                  autoComplete="off"
                />
              </form>

              <NavItem>
                <Link className="ipl-nav-link d-inline-block" to="/" onClick={closeMenu}>
                  Auctions
                </Link>
              </NavItem>
              <NavItem>
                <Link className="ipl-nav-link d-inline-block" to="/myauction" onClick={closeMenu}>
                  My Auctions
                </Link>
              </NavItem>
              <NavItem>
                <Link className="ipl-nav-link d-inline-block" to="/newauction" onClick={closeMenu}>
                  Create Auction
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

              {!user ? (
                <NavItem>
                  <Link className="ipl-nav-link ipl-nav-cta d-inline-block" to="/user-login" onClick={closeMenu}>
                    Sign In
                  </Link>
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
                    <button
                      type="button"
                      className="ipl-nav-link btn btn-link text-decoration-none p-0"
                      onClick={handleLogout}
                    >
                      Logout
                    </button>
                  </NavItem>
                </div>
              )}
            </Nav>
          </div>
        </Navbar>
      </Container>
    </div>
  );
};

export default TopNavbar;
