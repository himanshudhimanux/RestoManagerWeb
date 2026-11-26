import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import Modal from '../../components/common/Modal';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import useAuth from '../../hooks/useAuth';
import { tableApi } from '../../api/table.api';
import { getErrorCode, getErrorMessage } from '../../utils/apiError';
import { ROLES } from '../../utils/roles';

/**
 * Frees a table (ends its session). If the bill is unpaid the server refuses;
 * owners/managers can then free it anyway with a reason (audit-logged).
 */
export default function FreeTableDialog({ table, onClose, onFreed, billLink }) {
  const { user } = useAuth();
  const canForce = [ROLES.OWNER, ROLES.MANAGER].includes(user.role);
  const [unpaidMessage, setUnpaidMessage] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setUnpaidMessage('');
    setReason('');
    setError('');
  }, [table?._id]);

  if (!table) return null;

  const submit = async (force) => {
    if (force && reason.trim().length < 3) {
      setError('Give a reason (at least 3 characters)');
      return;
    }
    setSaving(true);
    try {
      const updated = await tableApi.closeSession(table._id, force ? { force: true, reason: reason.trim() } : undefined);
      toast.success(`Table ${table.number} is now available`);
      onFreed(updated);
    } catch (err) {
      if (getErrorCode(err) === 'BILL_UNPAID') setUnpaidMessage(getErrorMessage(err));
      else toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      show={Boolean(table)}
      onClose={onClose}
      preventClose={saving}
      title={`Free table ${table.number}?`}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Cancel</button>
          {unpaidMessage ? (
            canForce && (
              <LoadingButton className="btn btn-danger" loading={saving} onClick={() => submit(true)}>Free anyway</LoadingButton>
            )
          ) : (
            <LoadingButton loading={saving} onClick={() => submit(false)}>Free table</LoadingButton>
          )}
        </>
      }
    >
      {!unpaidMessage ? (
        <p className="mb-0">
          Guests at this table will no longer be able to order from their phones, and the table will show as available.
          Do this once the guests have left.
        </p>
      ) : (
        <>
          <div className="alert alert-warning">{unpaidMessage}</div>
          {billLink && <p><Link to={billLink}>Open the bill</Link> to take payment.</p>}
          {canForce ? (
            <FormInput
              as="textarea"
              label="Reason for freeing with an unpaid bill"
              name="reason"
              value={reason}
              onChange={(e) => { setReason(e.target.value); setError(''); }}
              error={error}
              rows={2}
              maxLength={200}
              hint="Recorded in the audit log. The bill can still be collected later."
              className="mb-0"
            />
          ) : (
            <p className="rm-text-muted mb-0">Ask a manager if the table must be freed without payment.</p>
          )}
        </>
      )}
    </Modal>
  );
}
