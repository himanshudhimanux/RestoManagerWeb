import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../components/common/Modal';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import useFetch from '../../hooks/useFetch';
import { billingApi } from '../../api/billing.api';
import { rupeesToPaise } from '../../utils/money';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { discountLabel } from './billingUi';

/** Apply a preset discount, or (owners/managers) a manual one with a reason. */
export default function ApplyDiscountModal({ show, sessionId, canManual, onClose, onApplied }) {
  const { data: presets } = useFetch(() => (show ? billingApi.discounts() : Promise.resolve([])), [show]);
  const [mode, setMode] = useState('preset');
  const [discountId, setDiscountId] = useState('');
  const [manual, setManual] = useState({ type: 'percent', value: '', reason: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!show) return;
    setMode('preset');
    setDiscountId('');
    setManual({ type: 'percent', value: '', reason: '' });
    setErrors({});
  }, [show]);

  const activePresets = (presets || []).filter((d) => d.isActive);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    let payload;
    if (mode === 'preset') {
      if (!discountId) {
        setErrors({ discountId: 'Choose a discount' });
        return;
      }
      payload = { discountId };
    } else {
      const next = {};
      let value;
      if (manual.type === 'percent') {
        const pct = Number(manual.value);
        if (!manual.value || Number.isNaN(pct) || pct <= 0 || pct > 100) next.value = 'Enter 0.01–100';
        else value = Math.round(pct * 100);
      } else {
        value = rupeesToPaise(manual.value);
        if (!value) next.value = 'Enter a valid amount';
      }
      if (manual.reason.trim().length < 3) next.reason = 'Give a reason (at least 3 characters)';
      setErrors(next);
      if (Object.keys(next).length) return;
      payload = { type: manual.type, value, reason: manual.reason.trim() };
    }

    setSaving(true);
    try {
      const bill = await billingApi.applyDiscount(sessionId, payload);
      toast.success('Discount applied');
      onApplied(bill);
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
      title="Apply discount"
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Cancel</button>
          <LoadingButton type="submit" form="discount-form" loading={saving}>Apply</LoadingButton>
        </>
      }
    >
      <form id="discount-form" onSubmit={submit} noValidate>
        {canManual && (
          <div className="rm-segmented mb-3" role="group" aria-label="Discount type">
            <button type="button" className={mode === 'preset' ? 'active' : ''} onClick={() => setMode('preset')}>Preset</button>
            <button type="button" className={mode === 'manual' ? 'active' : ''} onClick={() => setMode('manual')}>Manual</button>
          </div>
        )}

        {mode === 'preset' ? (
          activePresets.length ? (
            <fieldset>
              <legend className="visually-hidden">Preset discounts</legend>
              {activePresets.map((d) => (
                <label key={d._id} className="rm-choice">
                  <input type="radio" name="discount" checked={discountId === d._id} onChange={() => setDiscountId(d._id)} />
                  <span className="flex-grow-1">
                    <span className="fw-semibold d-block">{d.name}</span>
                    <span className="rm-text-sm rm-text-muted">
                      {discountLabel(d)}{d.minBillAmount ? ` · on bills over ₹${d.minBillAmount / 100}` : ''}
                    </span>
                  </span>
                </label>
              ))}
              {errors.discountId && <div className="invalid-feedback d-block">{errors.discountId}</div>}
            </fieldset>
          ) : (
            <p className="rm-text-muted mb-0">
              No preset discounts yet.{canManual ? ' Create them under Billing → Discounts, or use a manual discount.' : ' Ask a manager to create one.'}
            </p>
          )
        ) : (
          <>
            <div className="row g-3">
              <div className="col-5">
                <FormInput as="select" label="Type" name="type" value={manual.type} onChange={(e) => setManual((m) => ({ ...m, type: e.target.value }))} className="">
                  <option value="percent">Percentage</option>
                  <option value="flat">Flat amount</option>
                </FormInput>
              </div>
              <div className="col-7">
                <FormInput
                  label={manual.type === 'percent' ? 'Percentage' : 'Amount'}
                  name="value"
                  prefix={manual.type === 'percent' ? '%' : '₹'}
                  inputMode="decimal"
                  value={manual.value}
                  onChange={(e) => setManual((m) => ({ ...m, value: e.target.value }))}
                  error={errors.value}
                  className=""
                />
              </div>
            </div>
            <FormInput
              as="textarea"
              label="Reason"
              name="reason"
              value={manual.reason}
              onChange={(e) => setManual((m) => ({ ...m, reason: e.target.value }))}
              error={errors.reason}
              maxLength={200}
              rows={2}
              hint="Recorded in the audit log."
              className="mt-3 mb-0"
              required
            />
          </>
        )}
      </form>
    </Modal>
  );
}
