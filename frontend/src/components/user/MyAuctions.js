import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Container } from 'reactstrap';
import { UserContext } from '../../contexts/UserContextProvider';

const MyAuctions = () => {
  const { user } = useContext(UserContext);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!user || !user.id) {
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);
    setErrorMsg('');

    fetch(`/api/auctions/myauctions/${encodeURIComponent(user.id)}`, {
      credentials: 'include',
      signal: controller.signal
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load your auctions.');
        return res.json();
      })
      .then((data) => setItems(Array.isArray(data) ? data : []))
      .catch((err) => {
        if (err && err.name === 'AbortError') return;
        setErrorMsg('Unable to fetch your auctions from the backend server.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [user]);

  return (
    <Container className="my-4 px-3">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <span className="ipl-badge-role mb-1">Seller Dashboard</span>
          <h1 className="ipl-player-name" style={{ fontSize: '2.2rem' }}>
            My Auctions
          </h1>
        </div>
        <Link to="/newauction" className="ipl-btn-gold text-decoration-none">
          + Create Auction
        </Link>
      </div>

      <div className="ipl-panel overflow-hidden">
        {loading ? (
          <div className="p-5 text-center" style={{ color: '#A3B3CE' }}>
            Loading your auctions...
          </div>
        ) : errorMsg ? (
          <div className="p-5 text-center">
            <p className="ipl-alert-error mb-0">{errorMsg}</p>
          </div>
        ) : items.length === 0 ? (
          <div className="p-5 text-center">
            <p className="ipl-display fw-bold mb-1" style={{ color: '#F8FAFC', fontSize: '1.5rem' }}>
              You have not created any auctions yet
            </p>
            <p className="mb-3" style={{ color: '#A3B3CE', fontSize: '0.9rem' }}>
              Publish your first listing to start receiving live bids.
            </p>
            <Link to="/newauction" className="ipl-btn-gold text-decoration-none d-inline-block">
              Create Auction
            </Link>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table table-dark table-borderless mb-0 align-middle" style={{ background: 'transparent' }}>
              <thead>
                <tr style={{ background: 'rgba(6, 11, 26, 0.9)', borderBottom: '1px solid #FFD700', color: '#FFD700' }}>
                  <th className="py-3 ps-4">Item</th>
                  <th className="py-3">Initial Price</th>
                  <th className="py-3">Ends</th>
                  <th className="py-3 pe-4 text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid #243356' }}>
                    <td className="py-3 ps-4 fw-semibold" style={{ color: '#F8FAFC' }}>
                      {item.item_name}
                    </td>
                    <td className="ipl-tabular" style={{ color: '#FFD700' }}>
                      ${(Number(item.initial_price) || 0).toLocaleString()}
                    </td>
                    <td style={{ color: '#A3B3CE' }}>
                      {item.stop_date ? new Date(Number(item.stop_date)).toLocaleDateString() : '—'}
                    </td>
                    <td className="pe-4 text-end">
                      <Link to={`/${item.id}`} className="ipl-btn-ghost text-decoration-none">
                        View →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Container>
  );
};

export default MyAuctions;
