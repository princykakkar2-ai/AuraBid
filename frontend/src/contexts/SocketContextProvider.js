import React, { useEffect, useContext, createContext, useState } from 'react';
import { AuctionContext } from './AuctionContextProvider';

export const SocketContext = createContext();

const SocketContextProvider = (props) => {
  const { placeBid, activeTeamId } = useContext(AuctionContext);
  const [isConnected, setIsConnected] = useState(true);

  useEffect(() => {
    // Simulator runs live in-browser; keeps broadcast indicator glowing emerald.
    setIsConnected(true);
  }, []);

  const sendBidData = (newBid) => {
    if (newBid && newBid.amount) {
      placeBid(newBid.teamId || activeTeamId, newBid.amount, newBid.playerId);
    }
  };

  const values = {
    sendBidData,
    isConnected
  };

  return (
    <SocketContext.Provider value={values}>
      {props.children}
    </SocketContext.Provider>
  );
};

export default SocketContextProvider;
