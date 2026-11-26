import { UtensilsCrossed } from 'lucide-react';

/** Product logo. `subtitle` (e.g. restaurant name) renders under the wordmark. */
export default function BrandLogo({ subtitle, showText = true }) {
  return (
    <span className="rm-brand">
      <span className="rm-brand-mark" aria-hidden="true">
        <UtensilsCrossed size={18} />
      </span>
      {showText && (
        <span className="rm-brand-text">
          RestoManager
          {subtitle && <span className="rm-sidebar-restaurant">{subtitle}</span>}
        </span>
      )}
    </span>
  );
}
