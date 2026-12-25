import React, { createContext, useState, useEffect, useCallback, useMemo } from 'react';

export const UserContext = createContext();

const UserContextProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchUser = useCallback(async (signal) => {
    try {
      const response = await fetch('/auth/user', {
        credentials: 'include',
        signal
      });
      if (!response.ok) {
        setUser(null);
        return null;
      }
      const text = await response.text();
      if (!text) {
        setUser(null);
        return null;
      }
      const data = JSON.parse(text);
      if (data && data.id) {
        setUser(data);
        return data;
      }
      setUser(null);
      return null;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return null;
      }
      setUser(null);
      return null;
    } finally {
      if (!signal || !signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  const signIn = useCallback(async (email, password) => {
    const body = new URLSearchParams({
      username: (email || '').trim(),
      password: password || ''
    });

    const response = await fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      credentials: 'include',
      body
    });

    if (!response.ok) {
      throw new Error('Invalid email or password.');
    }

    const current = await fetchUser();
    if (!current) {
      throw new Error('Invalid email or password.');
    }
    return current;
  }, [fetchUser]);

  const signUp = useCallback(async ({ name, email, password, pictureUrl = '' }) => {
    const response = await fetch('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        name: name.trim(),
        email: email.trim(),
        password,
        pictureUrl
      })
    });

    if (!response.ok) {
      throw new Error('Registration failed. Please check your details and backend connection.');
    }

    return response.json();
  }, []);

  const signOut = useCallback(async () => {
    try {
      await fetch('/logout', {
        method: 'POST',
        credentials: 'include'
      });
    } catch {
      // Clear local session state even if the backend is offline.
    }
    setUser(null);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchUser(controller.signal);
    return () => controller.abort();
  }, [fetchUser]);

  const values = useMemo(() => ({
    user,
    setUser,
    loading,
    fetchUser,
    signIn,
    signUp,
    signOut
  }), [user, loading, fetchUser, signIn, signUp, signOut]);

  return (
    <UserContext value={values}>
      {children}
    </UserContext>
  );
};

export default UserContextProvider;
