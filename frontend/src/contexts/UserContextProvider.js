import React, { createContext, useCallback, useMemo, useState } from 'react';

export const UserContext = createContext();

const STORAGE_KEY = 'aurabid_display_name';

const UserContextProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { name: saved } : null;
    } catch {
      return null;
    }
  });

  const setDisplayName = useCallback((name) => {
    const trimmed = (name || '').trim();
    if (!trimmed) {
      setUser(null);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      return;
    }
    setUser({ name: trimmed });
    try {
      localStorage.setItem(STORAGE_KEY, trimmed);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const signOut = useCallback(() => {
    setDisplayName('');
  }, [setDisplayName]);

  const values = useMemo(() => ({
    user,
    setUser,
    loading: false,
    setDisplayName,
    signOut
  }), [user, setDisplayName, signOut]);

  return (
    <UserContext value={values}>
      {children}
    </UserContext>
  );
};

export default UserContextProvider;
