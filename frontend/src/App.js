import React, { useState } from 'react';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import Navbar from './components/partials/TopNavbar';
import Footer from './components/partials/Footer';
import CreateAd from './components/auction/CreateAd';
import AuctionDetail from './components/auction/AuctionDetail';
import MyAuctions from './components/user/MyAuctions';
import Home from './pages/Home';
import IplDemo from './pages/IplDemo';
import SocketContextProvider from './contexts/SocketContextProvider';
import UserContextProvider from './contexts/UserContextProvider';

const App = () => {
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <div className="App">
      <SocketContextProvider>
        <UserContextProvider>
          <Router>
            <Navbar searchQuery={searchQuery} setSearchQuery={setSearchQuery} />
            <div className="content">
              <Routes>
                <Route path="/" element={<Home searchQuery={searchQuery} />} />
                <Route path="/demo/ipl/*" element={<IplDemo />} />
                <Route path="/newauction" element={<CreateAd />} />
                <Route path="/create-room" element={<CreateAd />} />
                <Route path="/myauction" element={<MyAuctions />} />
                <Route path="/room/:roomCode" element={<AuctionDetail />} />
                {/* Keep /:id last so it does not intercept static or demo routes */}
                <Route path="/:id" element={<AuctionDetail />} />
              </Routes>
            </div>
            <Footer />
          </Router>
        </UserContextProvider>
      </SocketContextProvider>
    </div>
  );
};

export default App;
