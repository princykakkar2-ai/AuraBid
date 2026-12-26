import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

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
  const [isConnected, setIsConnected] = useState(false);
  const clientRef = useRef(null);
  const activeSubsRef = useRef(new Map());
  const pendingHandlersRef = useRef(new Map());

  useEffect(() => {
    if (process.env.NODE_ENV === 'test' || typeof window === 'undefined') {
      return undefined;
    }

    const client = new Client({
      webSocketFactory: () => new SockJS(getSockJsEndpoint()),
      reconnectDelay: 4000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      debug: () => {}
    });

    client.onConnect = () => {
      setIsConnected(true);
      // Resubscribe any room listeners registered before connect or across reconnects
      pendingHandlersRef.current.forEach((handlers, roomCode) => {
        if (!activeSubsRef.current.has(roomCode) && handlers.size > 0) {
          const sub = client.subscribe(`/topic/auction/${roomCode}`, (message) => {
            try {
              const event = JSON.parse(message.body);
              const set = pendingHandlersRef.current.get(roomCode);
              if (set) {
                set.forEach((fn) => fn(event));
              }
            } catch {
              // Ignore malformed frames
            }
          });
          activeSubsRef.current.set(roomCode, sub);
        }
      });
    };

    client.onWebSocketClose = () => {
      setIsConnected(false);
      activeSubsRef.current.clear();
    };

    client.onStompError = () => {
      setIsConnected(false);
    };

    clientRef.current = client;
    const activeSubs = activeSubsRef.current;
    client.activate();

    return () => {
      activeSubs.forEach((sub) => {
        try {
          sub.unsubscribe();
        } catch {
          // Ignore teardown errors
        }
      });
      activeSubs.clear();
      clientRef.current = null;
      client.deactivate();
    };
  }, []);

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
          // Ignore malformed frames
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
            try {
              sub.unsubscribe();
            } catch {
              // Ignore teardown errors
            }
            activeSubsRef.current.delete(normalized);
          }
        }
      }
    };
  }, []);

  const values = useMemo(() => ({
    isConnected,
    subscribeRoom
  }), [isConnected, subscribeRoom]);

  return (
    <SocketContext value={values}>
      {children}
    </SocketContext>
  );
};

export default SocketContextProvider;
