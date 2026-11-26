import { useId } from 'react';

/** Bootstrap switch with label and optional description. */
export default function SwitchInput({ label, description, checked, onChange, disabled = false, className = 'mb-3' }) {
  const id = useId();
  return (
    <div className={`form-check form-switch rm-switch ${className}`}>
      <input
        id={id}
        className="form-check-input"
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        aria-describedby={description ? `${id}-desc` : undefined}
      />
      <label className="form-check-label" htmlFor={id}>
        {label}
      </label>
      {description && (
        <div id={`${id}-desc`} className="form-text mt-0">
          {description}
        </div>
      )}
    </div>
  );
}
