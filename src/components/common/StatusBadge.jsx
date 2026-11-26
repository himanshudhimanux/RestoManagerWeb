// Soft-background status badges (DESIGN.md §2). Text is always shown, so
// status is never conveyed by color alone.
const PRESETS = {
  active: { tone: 'success', label: 'Active' },
  inactive: { tone: 'neutral', label: 'Inactive' },
  available: { tone: 'success', label: 'Available' },
  unavailable: { tone: 'neutral', label: 'Unavailable' },
  occupied: { tone: 'warning', label: 'Occupied' },
  pending: { tone: 'warning', label: 'Pending' },
  preparing: { tone: 'info', label: 'Preparing' },
  ready: { tone: 'success', label: 'Ready' },
  paid: { tone: 'success', label: 'Paid' },
  cancelled: { tone: 'danger', label: 'Cancelled' },
  failed: { tone: 'danger', label: 'Failed' },
};

export default function StatusBadge({ status, label, tone }) {
  const preset = PRESETS[status] || { tone: 'neutral', label: status };
  return (
    <span className={`rm-badge rm-badge-${tone || preset.tone}`}>
      <span className="rm-badge-dot" aria-hidden="true" />
      {label || preset.label}
    </span>
  );
}
