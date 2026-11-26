import { useEffect, useRef, useState } from 'react';
import { Banknote, Smartphone } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../../components/common/Modal';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import { billingApi } from '../../api/billing.api';
import { formatINR, paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import uuid from '../../utils/uuid';

/** Cash / counter-UPI payment with change calculation. Partial payments allowed. */
export default function RecordPaymentModal({ show, sessionId, balance, onClose, onRecorded }) {
  const [method, setMethod] = useState('cash');
  const [amount, setAmount] = useState('');
  const [tendered, setTendered] = useState('');
  const [reference, setReference] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  // One idempotency key per opened form: a double click or network retry can't record twice.
  const keyRef = useRef(uuid());

  useEffect(() => {
    if (!show) return;
    keyRef.current = uuid();
    setMethod('cash');
    setAmount(paiseToRupees(balance));
    setTendered('');
    setReference('');
    setErrors({});
  }, [show, balance]);

  const amountPaise = rupeesToPaise(amount);
  const tenderedPaise = rupeesToPaise(tendered);
  const change = method === 'cash' && amountPaise && tenderedPaise ? tenderedPaise - amountPaise : null;

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const next = {};
    if (!amountPaise || amountPaise <= 0) next.amount = 'Enter a valid amount';
    else if (amountPaise > balance) next.amount = `Cannot exceed the balance of ${formatINR(balance)}`;
    if (method === 'cash' && tendered && (tenderedPaise === null || tenderedPaise < amountPaise)) next.tendered = 'Cash received is less than the amount';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const result = await billingApi.recordPayment(sessionId, {
        method,
        amount: amountPaise,
        reference: method === 'upi' ? reference.trim() : '',
        idempotencyKey: keyRef.current,
      });
      toast.success(result.message);
      onRecorded(result);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      show={show}
      onClose={onClose}
      preventClose={saving}
      title="Record payment"
      subtitle={`Balance due: ${formatINR(balance)}`}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Cancel</button>
          <LoadingButton type="submit" form="payment-form" loading={saving}>
            Record {amountPaise ? formatINR(amountPaise) : 'payment'}
          </LoadingButton>
        </>
      }
    >
      <form id="payment-form" onSubmit={submit} noValidate>
        <div className="rm-method-choice mb-3" role="radiogroup" aria-label="Payment method">
          {[
            { id: 'cash', label: 'Cash', icon: Banknote },
            { id: 'upi', label: 'UPI at counter', icon: Smartphone },
          ].map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" role="radio" aria-checked={method === id} className={method === id ? 'active' : ''} onClick={() => setMethod(id)}>
              <Icon size={20} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>

        <FormInput
          label="Amount"
          name="amount"
          prefix="₹"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={errors.amount}
          hint={amountPaise && amountPaise < balance ? `Partial payment · ${formatINR(balance - amountPaise)} will remain` : null}
          required
        />

        {method === 'cash' ? (
          <>
            <FormInput
              label="Cash received (optional)"
              name="tendered"
              prefix="₹"
              inputMode="decimal"
              value={tendered}
              onChange={(e) => setTendered(e.target.value)}
              error={errors.tendered}
              className="mb-2"
            />
            {change !== null && change >= 0 && (
              <div className="rm-change" aria-live="polite">Change to return: <strong>{formatINR(change)}</strong></div>
            )}
          </>
        ) : (
          <FormInput
            label="UPI reference (optional)"
            name="reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            maxLength={60}
            hint="Last digits of the UPI transaction ID, for reconciliation."
            className="mb-0"
          />
        )}
      </form>
    </Modal>
  );
}
