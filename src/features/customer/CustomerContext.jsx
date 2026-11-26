import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { setCustomerToken, setSessionEndedHandler } from '../../api/customer.api';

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
    };
  }, [qrToken, session, startSession, endSession, cart, addToCart, setQuantity, updateLine, clearCart, orderNote]);

  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}

export function useCustomer() {
  const context = useContext(CustomerContext);
  if (!context) throw new Error('useCustomer must be used inside <CustomerProvider>');
  return context;
}
