import React, { useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Container, Navbar, NavbarToggler, Nav, NavItem } from 'reactstrap';
import { SocketContext } from '../../contexts/SocketContextProvider';
import { UserContext } from '../../contexts/UserContextProvider';

const TopNavbar = ({ searchQuery = '', setSearchQuery }) => {
  const { isConnected } = useContext(SocketContext);
  const { isAuthenticated, user, hasRole, logout } = useContext(UserContext);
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
    await logout();
    closeMenu();
    navigate('/login');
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
              {isConnected ? 'Live' : 'Standby'}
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
                  Explore
                </Link>
              </NavItem>

              {isAuthenticated && (
                <NavItem>
                  <Link className="ipl-nav-link d-inline-block" to="/participant/dashboard" onClick={closeMenu}>
                    My Bids
                  </Link>
                </NavItem>
              )}

              {isAuthenticated && hasRole('HOST', 'ADMIN') && (
                <>
                  <NavItem>
                    <Link className="ipl-nav-link d-inline-block" to="/host/dashboard" onClick={closeMenu}>
                      Host
                    </Link>
                  </NavItem>
                  <NavItem>
                    <Link className="ipl-nav-link d-inline-block" to="/newauction" onClick={closeMenu}>
                      Create Room
                    </Link>
                  </NavItem>
                </>
              )}

              <NavItem>
                <Link
                  className="ipl-nav-link d-inline-block"
                  to="/demo/ipl"
                  onClick={closeMenu}
                  style={{
                    color: '#FFD700',
                    border: '1px solid rgba(255, 215, 0, 0.45)',
                    borderRadius: '0.35rem',
                    padding: '0.32rem 0.65rem'
                  }}
                >
                  IPL Demo
                </Link>
              </NavItem>

              {!isAuthenticated ? (
                <>
                  <NavItem>
                    <Link className="ipl-nav-link d-inline-block" to="/register" onClick={closeMenu}>
                      Register
                    </Link>
                  </NavItem>
                  <NavItem>
                    <Link className="ipl-nav-link ipl-nav-cta d-inline-block" to="/login" onClick={closeMenu}>
                      Sign In
                    </Link>
                  </NavItem>
                </>
              ) : (
                <div className="d-flex align-items-center gap-2">
                  <Link
                    to="/profile"
                    onClick={closeMenu}
                    className="px-2 py-1 rounded ipl-display text-decoration-none"
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: '#FFD700',
                      background: 'rgba(255, 215, 0, 0.12)',
                      border: '1px solid rgba(255, 215, 0, 0.35)'
                    }}
                  >
                    {user?.fullName} ({user?.role})
                  </Link>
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
