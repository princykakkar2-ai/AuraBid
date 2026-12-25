import React, { createContext, useState, useEffect, useCallback } from 'react';
import { DEMO_CREDENTIALS, DEMO_USER } from '../data/iplData';

export const UserContext = createContext();

const UserContextProvider = (props) => {
  const [user, setUser] = useState(null);

  const persistUser = useCallback((nextUser) => {
    setUser(nextUser);
    if (nextUser) {
      localStorage.setItem('user', JSON.stringify(nextUser));
    } else {
      localStorage.removeItem('user');
    }
  }, []);

  const fetchUser = useCallback(async () => {
    try {
      const raw = localStorage.getItem('user');
      if (raw && raw !== 'null') {
        const parsed = JSON.parse(raw);
        setUser(parsed);
        return parsed;
      }
    } catch {
      localStorage.removeItem('user');
    }
    return null;
  }, []);

  const demoSignIn = useCallback((email, password) => {
    const normalizedEmail = (email || '').trim().toLowerCase();
    if (
      normalizedEmail === DEMO_CREDENTIALS.email &&
      password === DEMO_CREDENTIALS.password
    ) {
      persistUser(DEMO_USER);
      return DEMO_USER;
    }

    try {
      const savedDemo = JSON.parse(localStorage.getItem('ca_demo_account') || 'null');
      if (savedDemo && savedDemo.email.toLowerCase() === normalizedEmail && savedDemo.password === password) {
        const publicUser = {
          id: savedDemo.id,
          name: savedDemo.name,
          email: savedDemo.email,
          teamId: savedDemo.teamId || 'MI',
          pictureUrl: ''
        };
        persistUser(publicUser);
        return publicUser;
      }
    } catch {
      // Ignore corrupt localStorage entries.
    }

    return null;
  }, [persistUser]);

  const demoSignUp = useCallback(({ name, email, password, teamId }) => {
    const account = {
      id: teamId || 'MI',
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      teamId: teamId || 'MI',
      pictureUrl: ''
    };
    localStorage.setItem('ca_demo_account', JSON.stringify(account));
    return account;
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const values = {
    user,
    setUser,
    persistUser,
    fetchUser,
    demoSignIn,
    demoSignUp
  };

  return (
    <UserContext.Provider value={values}>
      {props.children}
    </UserContext.Provider>
  );
};

export default UserContextProvider;
