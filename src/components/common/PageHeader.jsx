/** Page title, supporting text and an optional primary action area. */
export default function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="rm-page-header">
      <div className="min-w-0">
        <h1 className="rm-page-title">{title}</h1>
        {subtitle && <p className="rm-page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="d-flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
