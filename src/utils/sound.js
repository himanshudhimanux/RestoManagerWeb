/**
 * Alert sounds (Web Audio API, no audio files), vibration and system notifications.
 *
 * Browsers only allow sound after the user has interacted with the page.
 * installAudioUnlock() (called once at start-up) unlocks audio on the first
 * click / tap / key press, so later alerts triggered by socket events can play.
 * Every function fails silently when the browser does not support it.
 */
let context = null;

function getContext() {
  if (!context) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    context = new Ctx();
  }
  return context;
}

/** Must run inside a user gesture. Resolves to true when sound can play. */
export async function unlockAudio() {
  try {
    const ctx = getContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') await ctx.resume();
    // A silent buffer finishes the unlock on iOS Safari.
    const source = ctx.createBufferSource();
    source.buffer = ctx.createBuffer(1, 1, 22050);
    source.connect(ctx.destination);
    source.start(0);
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export function isAudioUnlocked() {
  return context?.state === 'running';
}

const GESTURES = ['pointerdown', 'keydown', 'touchend'];

/** Unlocks audio on the first user interaction anywhere on the page. */
export function installAudioUnlock() {
  if (typeof document === 'undefined') return;
  const handler = async () => {
    if (await unlockAudio()) GESTURES.forEach((e) => document.removeEventListener(e, handler, true));
  };
  GESTURES.forEach((e) => document.addEventListener(e, handler, true));
}

function tone(ctx, { frequency, start, duration, volume, type = 'sine' }) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

function play(notes) {
  try {
    const ctx = getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime + 0.02;
    notes.forEach((n) => tone(ctx, { ...n, start: now + n.at }));
  } catch {
    // Audio unavailable.
  }
}

/** Short, soft two-tone chime. */
export function playChime() {
  play([
    { frequency: 880, at: 0, duration: 0.35, volume: 0.3 },
    { frequency: 1320, at: 0.18, duration: 0.35, volume: 0.3 },
  ]);
}

/** Loud, attention-grabbing alert (new order, bill request, order ready): three rising triplets. */
export function playAlert() {
  const notes = [];
  for (let r = 0; r < 3; r += 1) {
    [784, 988, 1319].forEach((frequency, i) => {
      notes.push({ frequency, at: r * 0.75 + i * 0.13, duration: 0.22, volume: 0.6, type: 'triangle' });
    });
  }
  play(notes);
}

export function vibrate(pattern = [300, 120, 300, 120, 500]) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    // Not supported.
  }
}

export function notificationPermission() {
  return typeof window !== 'undefined' && 'Notification' in window ? window.Notification.permission : 'unsupported';
}

/** Must run inside a user gesture. Resolves to the resulting permission. */
export async function requestNotificationPermission() {
  if (notificationPermission() !== 'default') return notificationPermission();
  try {
    return await window.Notification.requestPermission();
  } catch {
    return notificationPermission();
  }
}

/**
 * System notification, shown only while the tab is hidden (the page shows its
 * own toast otherwise). Uses the service worker API when present (required on Android).
 */
export async function showSystemNotification(title, { body = '', tag } = {}) {
  if (notificationPermission() !== 'granted' || document.visibilityState === 'visible') return;
  // data.url: the service worker opens / focuses this page when the notification is tapped.
  const options = { body, tag, renotify: Boolean(tag), icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: window.location.href } };
  try {
    const registration = await navigator.serviceWorker?.getRegistration?.();
    if (registration) {
      await registration.showNotification(title, options);
      return;
    }
    const n = new window.Notification(title, options);
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Not allowed in this context (e.g. Android Chrome without a service worker).
  }
}
