/** Placeholder rows shown while a list loads. */
export default function LoadingSkeleton({ rows = 5, height = 44 }) {
  return (
    <div className="placeholder-glow d-flex flex-column gap-2" role="status" aria-live="polite">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="placeholder rm-skeleton w-100" style={{ height }} />
      ))}
      <span className="visually-hidden">Loading...</span>
    </div>
  );
}
