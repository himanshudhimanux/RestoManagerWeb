import { Loader2 } from 'lucide-react';

export default function FullPageLoader({ label = 'Loading...' }) {
  return (
    <div className="rm-fullpage-loader" role="status" aria-live="polite">
      <Loader2 size={28} className="rm-spin" color="var(--rm-primary)" aria-hidden="true" />
      <span className="rm-text-sm">{label}</span>
    </div>
  );
}
