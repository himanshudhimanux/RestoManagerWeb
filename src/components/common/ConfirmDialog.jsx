import { AlertTriangle } from 'lucide-react';
import Modal from './Modal';
import LoadingButton from './LoadingButton';

/** Confirmation dialog for destructive or important actions (replaces window.confirm). */
export default function ConfirmDialog({
  show,
  title,
  message,
  confirmLabel = 'Confirm',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      show={show}
      onClose={onCancel}
      title={title}
      size="sm"
      preventClose={loading}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onCancel} disabled={loading}>
            Cancel
          </button>
          <LoadingButton className={`btn btn-${variant}`} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </LoadingButton>
        </>
      }
    >
      <div className="d-flex gap-3">
        <span className={`rm-confirm-icon rm-confirm-icon-${variant}`} aria-hidden="true">
          <AlertTriangle size={20} />
        </span>
        <div className="rm-text-body">{message}</div>
      </div>
    </Modal>
  );
}
