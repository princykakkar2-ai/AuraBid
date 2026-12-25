import React, { useEffect, createContext, useState, useCallback, useMemo, useRef } from 'react';

export const SocketContext = createContext();

const getSocketUrl = () => {
  if (process.env.REACT_APP_WS_URL) {
    return process.env.REACT_APP_WS_URL;
  }
  if (typeof window === 'undefined') {
    return 'ws://localhost:9000/anbud-socket';
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  if (window.location.hostname === 'localhost' && window.location.port === '3000') {
    return 'ws://localhost:9000/anbud-socket';
  }
  return `${protocol}//${window.location.host}/anbud-socket`;
};

const SocketContextProvider = ({ children }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState(null);
  const socketRef = useRef(null);

  useEffect(() => {
    if (typeof WebSocket === 'undefined') {
      return undefined;
    }

    let isActive = true;
    let socket;

    try {
      socket = new WebSocket(getSocketUrl());
      socketRef.current = socket;
    } catch {
      return undefined;
    }

    socket.onopen = () => {
      if (!isActive) {
        socket.close();
        return;
      }
      setIsConnected(true);
      try {
        socket.send(JSON.stringify({ action: 'connection', payload: {} }));
      } catch {
        // Ignore send errors on closing socket.
      }
    };

    socket.onmessage = (event) => {
      if (!isActive) return;
      try {
        const data = JSON.parse(event.data);
        setLastEvent({ ...data, receivedAt: Date.now() });
      } catch {
        // Ignore non-JSON frames.
      }
    };

    socket.onerror = () => {
      if (isActive) {
        setIsConnected(false);
      }
    };

    socket.onclose = () => {
      if (isActive) {
        setIsConnected(false);
      }
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };

    return () => {
      isActive = false;
      if (socket.readyState === WebSocket.OPEN) {
        socket.close();
      } else if (socket.readyState === WebSocket.CONNECTING) {
        socket.onopen = () => socket.close();
      }
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, []);

  const sendSocketEvent = useCallback((action, payload) => {
    const socket = socketRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ action, payload }));
      return true;
    }
    return false;
  }, []);

  const sendBidData = useCallback((newBid) => {
    if (!newBid) return false;
    return sendSocketEvent('bid', newBid);
  }, [sendSocketEvent]);

  const sendAuctionData = useCallback((newAuction) => {
    if (!newAuction) return false;
    return sendSocketEvent('auction', newAuction);
  }, [sendSocketEvent]);

  const sendMessage = useCallback((message) => {
    if (!message) return false;
    return sendSocketEvent('message', message);
  }, [sendSocketEvent]);

  const values = useMemo(() => ({
    isConnected,
    lastEvent,
    sendBidData,
    sendAuctionData,
    sendMessage
  }), [isConnected, lastEvent, sendBidData, sendAuctionData, sendMessage]);

  return (
    <SocketContext value={values}>
      {children}
    </SocketContext>
  );
};

export default SocketContextProvider;
