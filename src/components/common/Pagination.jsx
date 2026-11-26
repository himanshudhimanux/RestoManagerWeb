import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Previous / next pagination with a "Showing x–y of z" summary. */
export default function Pagination({ meta, onChange }) {
  if (!meta || meta.total === 0) return null;
  const { page, limit, total, totalPages } = meta;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <nav className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-3" aria-label="Pagination">
      <span className="rm-text-muted rm-text-sm">
        Showing {from}–{to} of {total}
      </span>
      {totalPages > 1 && (
        <div className="d-flex align-items-center gap-2">
          <button type="button" className="btn btn-light btn-sm" onClick={() => onChange(page - 1)} disabled={page <= 1}>
            <ChevronLeft size={15} aria-hidden="true" /> Previous
          </button>
          <span className="rm-text-sm" aria-current="page">
            Page {page} of {totalPages}
          </span>
          <button type="button" className="btn btn-light btn-sm" onClick={() => onChange(page + 1)} disabled={page >= totalPages}>
            Next <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </nav>
  );
}
