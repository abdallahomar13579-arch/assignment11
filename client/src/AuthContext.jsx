import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authApi from './api/auth.js';
import { setToken, setUnauthorizedHandler } from './api/request.js';

const KEY = 'readinglist.session'; // stores ONLY { token, user }, never the password
const AuthContext = createContext(null);

function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s.token === 'string' && s.user) return { token: s.token, user: s.user };
  } catch { /* corrupted value: ignore */ }
  return null;
}

export function AuthProvider({ children }) {
  // The lazy initializer runs before any child renders, so the request helper has the
  // token before the first request of a reloaded page.
  const [session, setSession] = useState(() => {
    const s = loadSession();
    setToken(s ? s.token : null);
    return s;
  });
  const [notice, setNotice] = useState('');

  const logout = useCallback((message = '') => {
    setToken(null);
    localStorage.removeItem(KEY);
    setSession(null);
    setNotice(typeof message === 'string' ? message : '');
  }, []);

  const login = useCallback(async (email, password) => {
    const { token, user } = await authApi.login({ email, password });
    setToken(token);
    localStorage.setItem(KEY, JSON.stringify({ token, user }));
    setSession({ token, user });
    setNotice('');
  }, []);

  const register = useCallback(async (email, password) => {
    await authApi.register({ email, password });
    await login(email, password);
  }, [login]);

  useEffect(() => {
    setUnauthorizedHandler(() => logout('Your session has expired. Please log in again.'));
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const value = useMemo(
    () => ({ user: session?.user ?? null, token: session?.token ?? null, notice, login, register, logout }),
    [session, notice, login, register, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
