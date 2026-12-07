import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from './api';
import { connectSocket, disconnectSocket } from './socket';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me')
      .then((d) => { setUser(d.user); connectSocket(); })
      .catch(() => setToken(null))
      .finally(() => setReady(true));
  }, []);

  const logout = useCallback(() => {
    setToken(null); setUser(null); disconnectSocket();
  }, []);

  useEffect(() => {
    window.addEventListener('dp:unauthorised', logout);
    return () => window.removeEventListener('dp:unauthorised', logout);
  }, [logout]);

  const finish = (d) => { setToken(d.token); setUser(d.user); connectSocket(); return d.user; };
  const login = async (email, password) => finish(await api('/auth/login', { method: 'POST', body: { email, password } }));
  const register = async (data) => finish(await api('/auth/register', { method: 'POST', body: data }));

  const value = useMemo(() => ({ user, ready, login, register, logout }), [user, ready, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
