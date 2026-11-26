/** Metric card (DESIGN.md §6): label, large value, small icon, optional hint. */
export default function StatCard({ label, value, icon: Icon, hint, loading = false }) {
  return (
    <div className="card h-100">
      <div className="card-body d-flex align-items-start justify-content-between gap-3">
        <div className="min-w-0">
          <div className="rm-text-muted fw-medium mb-1">{label}</div>
          {loading ? (
            <div className="placeholder-glow"><span className="placeholder rm-skeleton" style={{ width: 110, height: 30 }} /></div>
          ) : (
            <div className="rm-metric text-truncate">{value}</div>
          )}
          {hint && <div className="rm-text-sm rm-text-muted mt-1">{hint}</div>}
        </div>
        {Icon && (
          <span className="rm-stat-icon" aria-hidden="true">
            <Icon size={20} />
          </span>
        )}
      </div>
    </div>
  );
}
