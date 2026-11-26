import { Wifi, WifiOff } from 'lucide-react';
import { useRealtime } from './RealtimeProvider';

/** "Live" / "Reconnecting…" indicator (DESIGN.md §11, §20). */
export default function ConnectionBadge({ compact = false }) {
  const { status } = useRealtime();
  const live = status === 'connected';
  const label = live ? 'Live' : status === 'connecting' ? 'Connecting…' : 'Reconnecting…';

  return (
    <span className={`rm-badge ${live ? 'rm-badge-success' : 'rm-badge-warning'}`} role="status" aria-live="polite" title={live ? 'Receiving live updates' : 'Live updates paused; trying to reconnect'}>
      {live ? <Wifi size={13} aria-hidden="true" /> : <WifiOff size={13} aria-hidden="true" />}
      {compact ? <span className="visually-hidden">{label}</span> : label}
    </span>
  );
}
