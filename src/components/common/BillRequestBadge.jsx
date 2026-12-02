import { HandCoins } from 'lucide-react';
import { timeAgo } from '../../utils/time';

const PREFERENCE_LABELS = { table: 'bring to table', counter: 'at counter' };

/** "Bill requested" marker shown on tables and open bills when a diner asks for the bill. */
export default function BillRequestBadge({ request, className = '' }) {
  if (!request) return null;
  const how = PREFERENCE_LABELS[request.preference] || request.preference;
  return (
    <span
      className={`rm-badge rm-badge-success rm-badge-attention ${className}`}
      title={`Bill requested ${timeAgo(request.requestedAt)}${request.customerName ? ` by ${request.customerName}` : ''}`}
    >
      <HandCoins size={12} aria-hidden="true" /> Bill · {how}
    </span>
  );
}
