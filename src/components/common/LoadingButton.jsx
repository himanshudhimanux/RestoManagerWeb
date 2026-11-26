import { Loader2 } from 'lucide-react';

/**
 * Button that shows a spinner and is disabled while `loading`,
 * preventing duplicate submissions.
 */
export default function LoadingButton({
  loading = false,
  loadingText,
  children,
  className = 'btn btn-primary',
  type = 'button',
  disabled,
  ...rest
}) {
  return (
    <button type={type} className={className} disabled={loading || disabled} aria-busy={loading} {...rest}>
      {loading && <Loader2 size={16} className="rm-spin" aria-hidden="true" />}
      {loading && loadingText ? loadingText : children}
    </button>
  );
}
