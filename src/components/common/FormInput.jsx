import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/**
 * Labelled form control with inline error, hint, optional text prefix
 * (e.g. "+91", "₹") and a show/hide toggle for password fields.
 * `as` = 'input' (default) | 'textarea' | 'select' (pass <option>s as children).
 */
export default function FormInput({
  as = 'input',
  label,
  name,
  type = 'text',
  value,
  onChange,
  error,
  hint,
  prefix,
  required = false,
  className = 'mb-3',
  children,
  ...inputProps
}) {
  const id = useId();
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = as === 'input' && type === 'password';
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;

  const common = {
    id,
    name,
    value,
    onChange,
    'aria-invalid': Boolean(error),
    'aria-describedby': describedBy,
    required,
    ...inputProps,
  };

  let input;
  if (as === 'textarea') {
    input = <textarea className={`form-control${error ? ' is-invalid' : ''}`} rows={3} {...common} />;
  } else if (as === 'select') {
    input = (
      <select className={`form-select${error ? ' is-invalid' : ''}`} {...common}>
        {children}
      </select>
    );
  } else {
    input = (
      <input
        type={isPassword && showPassword ? 'text' : type}
        className={`form-control${error ? ' is-invalid' : ''}`}
        {...common}
      />
    );
  }

  let control = input;
  if (isPassword) {
    control = (
      <div className="rm-password-field">
        {input}
        <button
          type="button"
          className="rm-password-toggle"
          onClick={() => setShowPassword((v) => !v)}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-pressed={showPassword}
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    );
  } else if (prefix) {
    control = (
      <div className={`input-group${error ? ' has-validation' : ''}`}>
        <span className="input-group-text">{prefix}</span>
        {input}
      </div>
    );
  }

  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="form-label">
          {label}
          {required && <span className="text-danger ms-1" aria-hidden="true">*</span>}
        </label>
      )}
      {control}
      {error && (
        <div id={`${id}-error`} className="invalid-feedback d-block">
          {error}
        </div>
      )}
      {hint && !error && (
        <div id={`${id}-hint`} className="form-text">
          {hint}
        </div>
      )}
    </div>
  );
}
