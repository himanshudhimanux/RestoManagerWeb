/**
 * Progressive Web App wiring: service worker registration, the browser's
 * install prompt, and recovery from stale lazy-loaded chunks after a deploy.
 */
let deferredPrompt = null;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

export function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

export function isIos() {
  const ua = window.navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && window.navigator.maxTouchPoints > 1);
}

const RELOAD_KEY = 'rm.chunkReloadAt';

export function initPwa() {
  // Chrome / Edge / Android: keep the install prompt so the app can offer its own "Install app" button.
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify();
  });

  // A page opened before a deploy may ask for a code chunk that no longer exists: reload once.
  window.addEventListener('vite:preloadError', (event) => {
    let last = 0;
    try {
      last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0;
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch {
      // Storage unavailable: still try one reload.
    }
    if (Date.now() - last > 10000) {
      event.preventDefault();
      window.location.reload();
    }
  });

  // Development uses Vite's dev server; a service worker there would serve stale modules.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}

export function subscribeInstall(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function canPromptInstall() {
  return Boolean(deferredPrompt);
}

/** Shows the browser's install dialog. Resolves to 'accepted' | 'dismissed' | 'unavailable'. */
export async function promptInstall() {
  const event = deferredPrompt;
  if (!event) return 'unavailable';
  deferredPrompt = null;
  notify();
  event.prompt();
  const { outcome } = await event.userChoice;
  return outcome;
}
