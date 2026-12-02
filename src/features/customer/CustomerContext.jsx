import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { BellRing } from 'lucide-react';
import { setCustomerToken, setSessionEndedHandler } from '../../api/customer.api';
import { createSocket } from '../../realtime/socket';
import { playAlert, showSystemNotification, vibrate } from '../../utils/sound';
import { LAST_QR_KEY } from './customerResume';

const CustomerContext = createContext(null);

// Browser storage is a convenience here: the session token is short-lived and
// low-privilege, and the cart is only a draft. Everything is re-validated server-side.
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable (private mode): state lives in memory only.
  }
}

const sessionKey = (qrToken) => `rm.cust.${qrToken}`;
const cartKey = (sessionId) => `rm.cart.${sessionId}`;

function loadSession(qrToken) {
  const saved = read(sessionKey(qrToken));
  if (!saved?.token || !saved.expiresAt || saved.expiresAt < Date.now()) return null;
  return saved;
}

/** Identifies a cart line: same product + options + note are merged. */
export function lineKey({ productId, variant, addOns, instructions }) {
  const addOnIds = addOns.map((a) => a._id).sort().join(',');
  return [productId, variant?._id || '', addOnIds, (instructions || '').trim().toLowerCase()].join('|');
}

export function CustomerProvider({ qrToken, children }) {
  const [session, setSessionState] = useState(() => loadSession(qrToken));
  const [cart, setCart] = useState(() => (session ? read(cartKey(session.sessionId)) || [] : []));
  const [orderNote, setOrderNote] = useState('');

  // Keep the API client's token in sync.
  setCustomerToken(session?.token || null);

  useEffect(() => {
    if (session) write(cartKey(session.sessionId), cart);
  }, [cart, session]);

  const startSession = useCallback(
    (data) => {
      const saved = { ...data, expiresAt: Date.now() + data.expiresInSeconds * 1000 - 60000 };
      write(sessionKey(qrToken), saved);
      // Lets an installed app (which opens at "/") return the diner to this table's menu.
      write(LAST_QR_KEY, qrToken);
      setCustomerToken(saved.token);
      setSessionState(saved);
      setCart(read(cartKey(saved.sessionId)) || []);
    },
    [qrToken],
  );

  const endSession = useCallback(() => {
    write(sessionKey(qrToken), null);
    setCustomerToken(null);
    setSessionState(null);
    setCart([]);
  }, [qrToken]);

  useEffect(() => {
    setSessionEndedHandler((message) => {
      endSession();
      toast.error(message || 'Your table session has ended. Please start again.', { id: 'session-ended' });
    });
    return () => setSessionEndedHandler(null);
  }, [endSession]);

  // One live connection for the whole customer app (order status, bill changes).
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const token = session?.token;
  useEffect(() => {
    if (!token) return undefined;
    const s = createSocket('customer', () => token);
    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.connect();
    setSocket(s);
    return () => {
      s.removeAllListeners();
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [token]);

  // "Your order is ready" alert, wherever the diner is in the app.
  useEffect(() => {
    if (!socket) return undefined;
    const onUpdate = ({ orderId, orderNumber, status }) => {
      const label = orderNumber ? `Order #${orderNumber}` : 'Your order';
      if (status === 'ready') {
        playAlert();
        vibrate();
        toast(`${label} is ready!`, {
          id: `ready-${orderId}`,
          duration: 12000,
          icon: <BellRing size={20} color="#16A34A" aria-hidden="true" />,
          style: { fontWeight: 600 },
        });
        showSystemNotification(`${label} is ready!`, { body: 'It will be served at your table shortly.', tag: `ready-${orderId}` });
      } else if (status === 'cancelled') {
        vibrate([200]);
        toast.error(`${label} was cancelled by the restaurant.`, { id: `cancelled-${orderId}`, duration: 8000 });
      }
    };
    socket.on('order:updated', onUpdate);
    return () => socket.off('order:updated', onUpdate);
  }, [socket]);

  const addToCart = useCallback((line) => {
    setCart((items) => {
      const key = lineKey(line);
      const existing = items.find((i) => i.key === key);
      if (existing) {
        return items.map((i) => (i.key === key ? { ...i, quantity: Math.min(50, i.quantity + line.quantity) } : i));
      }
      return [...items, { ...line, key }];
    });
  }, []);

  const setQuantity = useCallback((key, quantity) => {
    setCart((items) =>
      quantity <= 0 ? items.filter((i) => i.key !== key) : items.map((i) => (i.key === key ? { ...i, quantity: Math.min(50, quantity) } : i)),
    );
  }, []);

  const updateLine = useCallback((key, patch) => {
    setCart((items) => {
      const updated = items.map((i) => (i.key === key ? { ...i, ...patch } : i));
      return updated.map((i) => ({ ...i, key: lineKey(i) }));
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setOrderNote('');
  }, []);

  const value = useMemo(() => {
    const itemCount = cart.reduce((n, i) => n + i.quantity, 0);
    const itemsTotal = cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    return {
      qrToken,
      session,
      startSession,
      endSession,
      cart,
      itemCount,
      itemsTotal,
      addToCart,
      setQuantity,
      updateLine,
      clearCart,
      orderNote,
      setOrderNote,
      socket,
      connected,
    };
  }, [qrToken, session, startSession, endSession, cart, addToCart, setQuantity, updateLine, clearCart, orderNote, socket, connected]);

  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}

/**
 * Subscribes to a customer socket event while the component is mounted.
 * 'connect' also fires after every reconnect: use it to re-sync data.
 */
export function useCustomerEvent(event, handler) {
  const { socket } = useCustomer();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(() => {
    if (!socket) return undefined;
    const listener = (...args) => handlerRef.current(...args);
    socket.on(event, listener);
    return () => socket.off(event, listener);
  }, [socket, event]);
}

export function useCustomer() {
  const context = useContext(CustomerContext);
  if (!context) throw new Error('useCustomer must be used inside <CustomerProvider>');
  return context;
}
