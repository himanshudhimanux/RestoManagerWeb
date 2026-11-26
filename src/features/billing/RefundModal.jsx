import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../components/common/Modal';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import { billingApi } from '../../api/billing.api';
import { formatINR, paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { METHOD_LABELS } from './billingUi';

export default function RefundModal({ payment, onClose, onRefunded }) {
  const refundable = payment ? payment.amount - payment.refundedAmount : 0;
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!payment) return;
    setAmount(paiseToRupees(refundable));
    setReason('');
    setErrors({});
  }, [payment, refundable]);

  if (!payment) return null;

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const value = rupeesToPaise(amount);
    const next = {};
    if (!value) next.amount = 'Enter a valid amount';
    else if (value > refundable) next.amount = `You can refund at most ${formatINR(refundable)}`;
    if (reason.trim().length < 3) next.reason = 'Give a reason (at least 3 characters)';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const updated = await billingApi.refund(payment._id, { amount: value, reason: reason.trim() });
      toast.success(payment.method === 'razorpay' ? 'Refund started with Razorpay' : 'Refund recorded');
      onRefunded(updated);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      show={Boolean(payment)}
      onClose={onClose}
      preventClose={saving}
      title="Refund payment"
      subtitle={`${METHOD_LABELS[payment.method]} · ${formatINR(payment.amount)} · refundable ${formatINR(refundable)}`}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Cancel</button>
          <LoadingButton type="submit" form="refund-form" className="btn btn-danger" loading={saving}>Refund</LoadingButton>
        </>
      }
    >
      <form id="refund-form" onSubmit={submit} noValidate>
        {payment.method === 'razorpay' ? (
          <p className="rm-text-muted">The money goes back to the customer&apos;s original payment method through Razorpay.</p>
        ) : (
          <p className="rm-text-muted">Return the money to the customer at the counter, then record it here.</p>
        )}
        <FormInput label="Amount" name="amount" prefix="₹" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} required />
        <FormInput as="textarea" label="Reason" name="reason" value={reason} onChange={(e) => setReason(e.target.value)} error={errors.reason} maxLength={200} rows={2} className="mb-0" required />
      </form>
    </Modal>
  );
}
