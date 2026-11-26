import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createSocket } from './socket';
import { getAccessToken, refreshSession } from '../api/client';

const RealtimeContext = createContext({ socket: null, status: 'offline' });

const AUTH_ERRORS = ['TOKEN_EXPIRED', 'INVALID_TOKEN', 'UNAUTHORIZED'];

/**
 * Staff real-time connection (one per tab). Handles token refresh: when the
 * server rejects or drops the socket because the access token expired, the
 * token is refreshed and the socket reconnects.
 * status: 'connecting' | 'connected' | 'reconnecting' | 'offline'
 */
export function RealtimeProvider({ children }) {
  const [status, setStatus] = useState('connecting');
  const [socket, setSocket] = useState(null);
  const refreshing = useRef(false);

  useEffect(() => {
    const s = createSocket('staff', getAccessToken);

    const reconnectWithFreshToken = async () => {
      if (refreshing.current) return;
      refreshing.current = true;
      try {
        await refreshSession();
        s.connect();
      } catch {
        setStatus('offline'); // the API interceptor handles session expiry
      } finally {
        refreshing.current = false;
      }
    };

    s.on('connect', () => setStatus('connected'));
    s.on('disconnect', (reason) => {
      setStatus('reconnecting');
      // The server closes sockets when the access token expires; reconnect with a new one.
      if (reason === 'io server disconnect') reconnectWithFreshToken();
    });
    s.on('connect_error', (err) => {
      setStatus('reconnecting');
      if (AUTH_ERRORS.includes(err?.data?.code)) reconnectWithFreshToken();
    });
    s.io.on('reconnect_attempt', () => setStatus('reconnecting'));

    s.connect();
    setSocket(s);
    return () => {
      s.removeAllListeners();
      s.disconnect();
    };
  }, []);

  const value = useMemo(() => ({ socket, status }), [socket, status]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  return useContext(RealtimeContext);
}

/**
 * Subscribes to a socket event for the component's lifetime.
 * The 'connect' event also fires after every reconnect — use it to re-sync data.
 */
export function useSocketEvent(event, handler) {
  const { socket } = useRealtime();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!socket) return undefined;
    const listener = (...args) => handlerRef.current(...args);
    socket.on(event, listener);
    return () => socket.off(event, listener);
  }, [socket, event]);
}
