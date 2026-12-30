import React, { useState } from 'react';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import Navbar from './components/partials/TopNavbar';
import Footer from './components/partials/Footer';
import CreateAd from './components/auction/CreateAd';
import AuctionDetail from './components/auction/AuctionDetail';
import ProtectedRoute from './components/protected/ProtectedRoute';
import Home from './pages/Home';
import IplDemo from './pages/IplDemo';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ProfilePage from './pages/ProfilePage';
import PublicProfilePage from './pages/PublicProfilePage';
import HostDashboard from './pages/HostDashboard';
import ParticipantDashboard from './pages/ParticipantDashboard';
import NotificationsPage from './pages/NotificationsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import LeaderboardPage from './pages/LeaderboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import SocketContextProvider from './contexts/SocketContextProvider';
import UserContextProvider from './contexts/UserContextProvider';
import ThemeContextProvider from './contexts/ThemeContextProvider';

const App = () => {
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <div className="App">
      <ThemeContextProvider>
        <UserContextProvider>
          <SocketContextProvider>
            <Router>
              <Navbar searchQuery={searchQuery} setSearchQuery={setSearchQuery} />
              <div className="content">
                <Routes>
                  <Route path="/" element={<Home searchQuery={searchQuery} />} />
                  <Route path="/demo/ipl/*" element={<IplDemo />} />
                  <Route path="/leaderboard" element={<LeaderboardPage />} />
                  <Route path="/users/:userId" element={<PublicProfilePage />} />

                  {/* Authentication */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/user-login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/user-register" element={<RegisterPage />} />

                  {/* Protected User & Role Routes */}
                  <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                  <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
                  <Route path="/participant/dashboard" element={<ProtectedRoute><ParticipantDashboard /></ProtectedRoute>} />
                  <Route path="/myauction" element={<ProtectedRoute><ParticipantDashboard /></ProtectedRoute>} />
                  <Route path="/host/dashboard" element={<ProtectedRoute allowedRoles={['HOST', 'ADMIN']}><HostDashboard /></ProtectedRoute>} />
                  <Route path="/analytics" element={<ProtectedRoute allowedRoles={['HOST', 'ADMIN']}><AnalyticsPage /></ProtectedRoute>} />
                  <Route path="/admin" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminDashboardPage /></ProtectedRoute>} />
                  <Route path="/newauction" element={<ProtectedRoute allowedRoles={['HOST', 'ADMIN']}><CreateAd /></ProtectedRoute>} />
                  <Route path="/create-room" element={<ProtectedRoute allowedRoles={['HOST', 'ADMIN']}><CreateAd /></ProtectedRoute>} />

                  {/* Room Detail (keep /:id last so it does not intercept static/demo routes) */}
                  <Route path="/room/:roomCode" element={<AuctionDetail />} />
                  <Route path="/:id" element={<AuctionDetail />} />
                </Routes>
              </div>
              <Footer />
            </Router>
          </SocketContextProvider>
        </UserContextProvider>
      </ThemeContextProvider>
    </div>
  );
};

export default App;
