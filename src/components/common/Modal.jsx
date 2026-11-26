import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible modal built on Bootstrap's markup, controlled by React state
 * (no Bootstrap JS). Escape / backdrop close it unless `preventClose`.
 * Full-screen on small phones.
 */
export default function Modal({ show, onClose, title, subtitle, size = 'md', footer, preventClose = false, children }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const preventRef = useRef(preventClose);
  preventRef.current = preventClose;

  useEffect(() => {
    if (!show) return undefined;
    const previouslyFocused = document.activeElement;
    document.body.classList.add('modal-open');

    // Focus the first form field, else the first focusable element.
    const dialog = dialogRef.current;
    const first = dialog?.querySelector('input, select, textarea') || dialog?.querySelector(FOCUSABLE);
    first?.focus();

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !preventRef.current) onCloseRef.current?.();
      if (e.key === 'Tab' && dialog) {
        // Keep keyboard focus inside the dialog.
        const items = [...dialog.querySelectorAll(FOCUSABLE)];
        if (!items.length) return;
        const [firstItem, lastItem] = [items[0], items[items.length - 1]];
        if (e.shiftKey && document.activeElement === firstItem) {
          e.preventDefault();
          lastItem.focus();
        } else if (!e.shiftKey && document.activeElement === lastItem) {
          e.preventDefault();
          firstItem.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('modal-open');
      previouslyFocused?.focus?.();
    };
  }, [show]);

  if (!show) return null;

  const sizeClass = size === 'lg' ? ' modal-lg' : size === 'sm' ? ' modal-sm' : '';

  return createPortal(
    <>
      <div className="modal-backdrop show" />
      <div
        className="modal d-block"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && !preventClose) onClose?.();
        }}
      >
        <div className={`modal-dialog modal-dialog-centered modal-dialog-scrollable modal-fullscreen-sm-down${sizeClass}`} ref={dialogRef}>
          <div className="modal-content">
            <div className="modal-header">
              <div className="min-w-0">
                <h2 className="rm-section-title mb-0" id={titleId}>{title}</h2>
                {subtitle && <p className="rm-text-muted mb-0 mt-1">{subtitle}</p>}
              </div>
              <button
                type="button"
                className="btn btn-light btn-icon ms-auto"
                onClick={onClose}
                disabled={preventClose}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
