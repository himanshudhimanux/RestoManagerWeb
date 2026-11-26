import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** Mobile bottom sheet (centered dialog on wider screens). Esc / backdrop close it. */
export default function BottomSheet({ show, onClose, title, children, footer }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!show) return undefined;
    const previouslyFocused = document.activeElement;
    document.body.classList.add('modal-open');
    panelRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onCloseRef.current?.();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
      previouslyFocused?.focus?.();
    };
  }, [show]);

  if (!show) return null;

  return createPortal(
    <div className="rm-sheet-root">
      <div className="rm-sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="rm-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={panelRef}>
        <button type="button" className="rm-sheet-close" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>
        <h2 id={titleId} className="visually-hidden">{title}</h2>
        <div className="rm-sheet-body">{children}</div>
        {footer && <div className="rm-sheet-footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
