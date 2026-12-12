import { useCallback, useEffect, useMemo, useState } from 'react';
import AuthContext from './AuthContext';
import authService from '../services/authService';

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => authService.hasSession());
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    let active = true;
    const hasSession = authService.hasSession();

    async function restoreSession() {
      try {
        const data = await authService.getProfile();

        if (active) {
          setUser(data.user ?? data);
        }
      } catch (error) {
        if (active) {
          if (error.status === 401) {
            localStorage.removeItem('shopsphere_session');
            setUser(null);
          } else {
            setSessionError('Unable to restore your session. Please try again.');
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    const expired = () => setUser(null);
    const sync = (e) => {
      if (e.key === 'shopsphere_session') window.location.reload();
    };
    window.addEventListener('session-ended', expired);
    window.addEventListener('storage', sync);
    if (hasSession) {
      queueMicrotask(() => {
        if (active) restoreSession();
      });
    }

    return () => {
      active = false;
      window.removeEventListener('session-ended', expired);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authService.login(credentials);
    const currentUser = data.user ?? data;

    setUser(currentUser);
    setSessionError('');

    return currentUser;
  }, []);

  const register = useCallback(async (details) => {
    const { user } = await authService.register(details);
    setSessionError('');
    setUser(user);
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setSessionError('');
  }, []);

  const updateProfile = useCallback(async (details) => {
    await authService.updateProfile(details);

    const data = await authService.getProfile();
    setUser(data.user ?? data);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      sessionError,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      updateProfile,
    }),
    [user, loading, sessionError, login, register, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthProvider;
