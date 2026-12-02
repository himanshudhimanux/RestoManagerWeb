import { useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';

function subscribe(listener) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

/** Thin banner while the device has no connection (live orders and payments need the network). */
export default function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <div className="rm-offline-banner" role="status">
      <WifiOff size={15} aria-hidden="true" /> You&apos;re offline. Changes can&apos;t be saved until you reconnect.
    </div>
  );
}
