import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../components/common/Modal';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import { orderApi } from '../../api/order.api';
import { getErrorMessage } from '../../utils/apiError';

const QUICK_REASONS = ['Item out of stock', 'Customer request', 'Duplicate order', 'Kitchen closed'];

/** Cancel / reject with a required reason (DESIGN.md §7: confirmation dialogs). */
export default function CancelOrderDialog({ order, onClose, onCancelled }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const isReject = order?.status === 'new';

  useEffect(() => {
    setReason('');
    setError('');
  }, [order?._id]);

  if (!order) return null;

  const submit = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError('Please give a reason (at least 3 characters)');
      return;
    }
    setSaving(true);
    try {
      const updated = await orderApi.setStatus(order._id, 'cancelled', reason.trim());
      toast.success(`Order #${order.orderNumber} ${isReject ? 'rejected' : 'cancelled'}`);
      onCancelled(updated);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      show={Boolean(order)}
      onClose={onClose}
      preventClose={saving}
      title={`${isReject ? 'Reject' : 'Cancel'} order #${order.orderNumber}?`}
      subtitle="The customer will see that the order was cancelled."
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Keep order</button>
          <LoadingButton type="submit" form="cancel-order-form" className="btn btn-danger" loading={saving}>
            {isReject ? 'Reject order' : 'Cancel order'}
          </LoadingButton>
        </>
      }
    >
      <form id="cancel-order-form" onSubmit={submit} noValidate>
        <div className="d-flex flex-wrap gap-2 mb-3">
          {QUICK_REASONS.map((r) => (
            <button key={r} type="button" className={`btn btn-sm ${reason === r ? 'btn-outline-primary' : 'btn-light'}`} onClick={() => { setReason(r); setError(''); }}>
              {r}
            </button>
          ))}
        </div>
        <FormInput
          as="textarea"
          label="Reason"
          name="reason"
          value={reason}
          onChange={(e) => { setReason(e.target.value); setError(''); }}
          error={error}
          maxLength={200}
          rows={2}
          className="mb-0"
          required
        />
      </form>
    </Modal>
  );
}
