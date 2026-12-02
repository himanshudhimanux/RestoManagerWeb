// Kept separate from CustomerContext so the main bundle doesn't pull in the customer app.
export const LAST_QR_KEY = 'rm.lastQr';

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

/** QR token of the diner's still-valid table session on this device, if any. */
export function resumableQrToken() {
  const qrToken = read(LAST_QR_KEY);
  if (typeof qrToken !== 'string') return null;
  const saved = read(`rm.cust.${qrToken}`);
  return saved?.token && saved.expiresAt > Date.now() ? qrToken : null;
}
