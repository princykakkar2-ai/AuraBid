import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';

export const UserContext = createContext();

const TOKEN_KEY = 'aurabid_jwt_token';
const USER_KEY = 'aurabid_user';

const readToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
};

const readUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const UserContextProvider = ({ children }) => {
  const [token, setToken] = useState(readToken);
  const [user, setUser] = useState(readUser);
  const [loading, setLoading] = useState(() => Boolean(readToken()));
  const [authNotice, setAuthNotice] = useState('');

  const clearSession = useCallback((notice = '') => {
    setToken('');
    setUser(null);
    setAuthNotice(notice);
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const saveSession = useCallback((nextToken, nextUser) => {
    setToken(nextToken);
    setUser(nextUser);
    setAuthNotice('');
    try {
      localStorage.setItem(TOKEN_KEY, nextToken);
      localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const authFetch = useCallback(async (url, options = {}) => {
    const headers = {
      ...(options.headers || {})
    };
    const activeToken = token || readToken();
    if (activeToken && !headers.Authorization) {
      headers.Authorization = `Bearer ${activeToken}`;
    }
    const response = await fetch(url, { ...options, headers });
    if (response.status === 401 && activeToken) {
      clearSession('Your session has expired. Please sign in again.');
    }
    return response;
  }, [token, clearSession]);

  const refreshProfile = useCallback(async (signal) => {
    const activeToken = readToken();
    if (!activeToken) {
      setLoading(false);
      return null;
    }
    try {
      const response = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${activeToken}` },
        signal
      });
      if (!response.ok) {
        clearSession('Session expired or invalidated. Please sign in again.');
        return null;
      }
      const data = await response.json();
      setUser(data);
      try {
        localStorage.setItem(USER_KEY, JSON.stringify(data));
      } catch {
        // Ignore storage errors
      }
      return data;
    } catch (err) {
      if (err && err.name === 'AbortError') return null;
      return null;
    } finally {
      if (!signal || !signal.aborted) {
        setLoading(false);
      }
    }
  }, [clearSession]);

  useEffect(() => {
    if (process.env.NODE_ENV === 'test') {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    refreshProfile(controller.signal);
    return () => controller.abort();
  }, [refreshProfile]);

  const register = useCallback(async ({ fullName, email, password, confirmPassword }) => {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, email, password, confirmPassword })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(data.message || 'Registration failed');
      err.fieldErrors = data.fieldErrors || null;
      throw err;
    }
    saveSession(data.token, data.user);
    return data.user;
  }, [saveSession]);

  const login = useCallback(async ({ email, password }) => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(data.message || 'Invalid email or password');
      err.fieldErrors = data.fieldErrors || null;
      throw err;
    }
    saveSession(data.token, data.user);
    return data.user;
  }, [saveSession]);

  const logout = useCallback(async () => {
    const activeToken = token || readToken();
    if (activeToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${activeToken}` }
        });
      } catch {
        // Proceed with client session teardown even if offline
      }
    }
    clearSession('');
  }, [token, clearSession]);

  const hasRole = useCallback((...roles) => {
    if (!user || !user.role) return false;
    return roles.includes(user.role);
  }, [user]);

  const values = useMemo(() => ({
    user,
    token,
    loading,
    authNotice,
    setAuthNotice,
    isAuthenticated: Boolean(user && token),
    hasRole,
    login,
    register,
    logout,
    refreshProfile,
    authFetch
  }), [user, token, loading, authNotice, hasRole, login, register, logout, refreshProfile, authFetch]);

  return (
    <UserContext value={values}>
      {children}
    </UserContext>
  );
};

export default UserContextProvider;
