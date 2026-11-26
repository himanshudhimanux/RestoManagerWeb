/** Icon + heading + explanation + optional action (DESIGN.md §22). */
export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="rm-empty-state">
      {Icon && (
        <div className="rm-empty-icon" aria-hidden="true">
          <Icon size={26} />
        </div>
      )}
      <h2 className="rm-section-title mb-2">{title}</h2>
      {description && <p className="rm-text-muted mb-0">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
