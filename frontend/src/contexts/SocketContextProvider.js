import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { UserContext } from './UserContextProvider';

export const SocketContext = createContext();

const getSockJsEndpoint = () => {
  if (process.env.REACT_APP_WS_URL) {
    return process.env.REACT_APP_WS_URL;
  }
  if (typeof window === 'undefined') {
    return 'http://localhost:9000/ws';
  }
  if (window.location.hostname === 'localhost' && window.location.port === '3000') {
    return 'http://localhost:9000/ws';
  }
  return `${window.location.origin}/ws`;
};

const SocketContextProvider = ({ children }) => {
  const { token } = useContext(UserContext);
  const [connectionStatus, setConnectionStatus] = useState('DISCONNECTED');
  const clientRef = useRef(null);
  const activeSubsRef = useRef(new Map());
  const pendingHandlersRef = useRef(new Map());
  const errorHandlersRef = useRef(new Set());
  const errorSubRef = useRef(null);

  useEffect(() => {
    if (process.env.NODE_ENV === 'test' || typeof window === 'undefined') {
      return undefined;
    }

    setConnectionStatus('CONNECTING');
    const connectHeaders = token ? { Authorization: `Bearer ${token}` } : {};

    const client = new Client({
      webSocketFactory: () => new SockJS(getSockJsEndpoint()),
      connectHeaders,
      reconnectDelay: 3500,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      debug: () => {}
    });

    const activeSubs = activeSubsRef.current;

    const attachRoomSub = (roomCode) => {
      if (!client.connected || activeSubs.has(roomCode)) return;
      const sub = client.subscribe(`/topic/auction/${roomCode}`, (message) => {
        try {
          const event = JSON.parse(message.body);
          const set = pendingHandlersRef.current.get(roomCode);
          if (set) {
            set.forEach((fn) => fn(event));
          }
        } catch {
          // Ignore malformed JSON frames
        }
      });
      activeSubs.set(roomCode, sub);
    };

    client.onConnect = () => {
      setConnectionStatus('CONNECTED');
      pendingHandlersRef.current.forEach((handlers, roomCode) => {
        if (handlers.size > 0) {
          attachRoomSub(roomCode);
        }
      });
      if (token) {
        errorSubRef.current = client.subscribe('/user/queue/errors', (message) => {
          try {
            const payload = JSON.parse(message.body);
            errorHandlersRef.current.forEach((fn) => fn(payload));
          } catch {
            // Ignore malformed error frames
          }
        });
      }
    };

    client.onWebSocketClose = () => {
      activeSubs.clear();
      errorSubRef.current = null;
      setConnectionStatus('RECONNECTING');
    };

    client.onStompError = () => {
      setConnectionStatus('DISCONNECTED');
    };

    clientRef.current = client;
    client.activate();

    return () => {
      activeSubs.forEach((sub) => {
        try { sub.unsubscribe(); } catch { /* ignore */ }
      });
      activeSubs.clear();
      if (errorSubRef.current) {
        try { errorSubRef.current.unsubscribe(); } catch { /* ignore */ }
        errorSubRef.current = null;
      }
      clientRef.current = null;
      client.deactivate();
      setConnectionStatus('DISCONNECTED');
    };
  }, [token]);

  const subscribeRoom = useCallback((roomCode, onEvent) => {
    if (!roomCode || typeof onEvent !== 'function') {
      return () => {};
    }
    const normalized = roomCode.trim().toUpperCase();

    let handlers = pendingHandlersRef.current.get(normalized);
    if (!handlers) {
      handlers = new Set();
      pendingHandlersRef.current.set(normalized, handlers);
    }
    handlers.add(onEvent);

    const client = clientRef.current;
    if (client && client.connected && !activeSubsRef.current.has(normalized)) {
      const sub = client.subscribe(`/topic/auction/${normalized}`, (message) => {
        try {
          const event = JSON.parse(message.body);
          const set = pendingHandlersRef.current.get(normalized);
          if (set) {
            set.forEach((fn) => fn(event));
          }
        } catch {
          // Ignore malformed JSON frames
        }
      });
      activeSubsRef.current.set(normalized, sub);
    }

    return () => {
      const set = pendingHandlersRef.current.get(normalized);
      if (set) {
        set.delete(onEvent);
        if (set.size === 0) {
          pendingHandlersRef.current.delete(normalized);
          const sub = activeSubsRef.current.get(normalized);
          if (sub) {
            try { sub.unsubscribe(); } catch { /* ignore */ }
            activeSubsRef.current.delete(normalized);
          }
        }
      }
    };
  }, []);

  const subscribeErrors = useCallback((onError) => {
    if (typeof onError !== 'function') return () => {};
    errorHandlersRef.current.add(onError);
    return () => errorHandlersRef.current.delete(onError);
  }, []);

  const publish = useCallback((destination, payload = {}) => {
    const client = clientRef.current;
    if (!client || !client.connected) return false;
    client.publish({
      destination,
      body: JSON.stringify(payload)
    });
    return true;
  }, []);

  const values = useMemo(() => ({
    isConnected: connectionStatus === 'CONNECTED',
    connectionStatus,
    subscribeRoom,
    subscribeErrors,
    publish
  }), [connectionStatus, subscribeRoom, subscribeErrors, publish]);

  return (
    <SocketContext value={values}>
      {children}
    </SocketContext>
  );
};

export default SocketContextProvider;
