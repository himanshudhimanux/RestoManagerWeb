import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { authApi } from '../api/auth.api';
import { refreshSession, setAccessToken, setSessionExpiredHandler } from '../api/client';

export const AuthContext = createContext(null);

const GUEST = { status: 'guest', user: null, restaurant: null };

export function AuthProvider({ children }) {
  // status: 'loading' (restoring session) | 'authenticated' | 'guest'
  const [state, setState] = useState({ status: 'loading', user: null, restaurant: null });

  const applySession = useCallback(({ accessToken, user, restaurant }) => {
    if (accessToken) setAccessToken(accessToken);
    setState({ status: 'authenticated', user, restaurant });
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setState(GUEST);
  }, []);

  // Restore the session from the refresh cookie on first load.
  useEffect(() => {
    let cancelled = false;
    refreshSession()
      .then((data) => !cancelled && applySession(data))
      .catch(() => !cancelled && setState(GUEST));
    return () => {
      cancelled = true;
    };
  }, [applySession]);

  // Called by the Axios interceptor when a refresh fails mid-session.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      clearSession();
      toast.error('Your session has expired. Please log in again.', { id: 'session-expired' });
    });
    return () => setSessionExpiredHandler(null);
  }, [clearSession]);

  const login = useCallback(
    async (credentials) => {
      const data = await authApi.login(credentials);
      applySession(data);
      return data;
    },
    [applySession],
  );

  const register = useCallback(
    async (payload) => {
      const data = await authApi.register(payload);
      applySession(data);
      return data;
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Even if the request fails, clear the local session.
    }
    clearSession();
  }, [clearSession]);

  const changePassword = useCallback(async (payload) => {
    const data = await authApi.changePassword(payload);
    setAccessToken(data.accessToken);
    return data;
  }, []);

  // Keeps the sidebar/header in sync after the profile, logo, etc. change.
  const updateRestaurant = useCallback((restaurant) => {
    setState((s) => ({
      ...s,
      restaurant: s.restaurant
        ? { ...s.restaurant, name: restaurant.name, logoUrl: restaurant.logoUrl, status: restaurant.status }
        : s.restaurant,
    }));
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      isAuthenticated: state.status === 'authenticated',
      login,
      register,
      logout,
      changePassword,
      updateRestaurant,
    }),
    [state, login, register, logout, changePassword, updateRestaurant],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
