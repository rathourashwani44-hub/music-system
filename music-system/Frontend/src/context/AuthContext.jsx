import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, onUnauthorized, setToken } from '../api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
    return onUnauthorized(() => setUser(null));
  }, []);

  const login = useCallback(async (email, password) => {
    const d = await api.post('/auth/login', { email, password });
    setToken(d.token);
    setUser(d.user);
    return d.user;
  }, []);

  const register = useCallback(async (payload) => {
    const d = await api.post('/auth/register', payload);
    setToken(d.token);
    setUser(d.user);
    return d.user;
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    setToken('');
    setUser(null);
  }, []);

  const setLiked = useCallback((songId, liked) => {
    setUser((u) =>
      u
        ? {
            ...u,
            likedSongs: liked
              ? [...new Set([...u.likedSongs, songId])]
              : u.likedSongs.filter((id) => id !== songId),
          }
        : u
    );
  }, []);

  const hasRole = useCallback((...roles) => !!user && roles.includes(user.role), [user]);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, setLiked, hasRole }),
    [user, loading, login, register, logout, setLiked, hasRole]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
