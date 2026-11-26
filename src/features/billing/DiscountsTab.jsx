import { useEffect, useState } from 'react';
import { BadgePercent, Pencil, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../../components/common/Modal';
import FormInput from '../../components/common/FormInput';
import SwitchInput from '../../components/common/SwitchInput';
import LoadingButton from '../../components/common/LoadingButton';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import StatusBadge from '../../components/common/StatusBadge';
import useFetch from '../../hooks/useFetch';
import { billingApi } from '../../api/billing.api';
import { paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { discountLabel } from './billingUi';

function DiscountFormModal({ discount, onClose, onSaved }) {
  const show = discount !== undefined;
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!show) return;
    setValues(
      discount
        ? {
            name: discount.name,
            type: discount.type,
            value: discount.type === 'percent' ? String(discount.value / 100) : paiseToRupees(discount.value),
            maxAmount: paiseToRupees(discount.maxAmount),
            minBillAmount: discount.minBillAmount ? paiseToRupees(discount.minBillAmount) : '',
            isActive: discount.isActive,
          }
        : { name: '', type: 'percent', value: '', maxAmount: '', minBillAmount: '', isActive: true },
    );
    setErrors({});
  }, [show, discount]);

  if (!show) return null;
  const set = (patch) => setValues((v) => ({ ...v, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const next = {};
    if (values.name.trim().length < 2) next.name = 'Name must be at least 2 characters';
    let value;
    if (values.type === 'percent') {
      const pct = Number(values.value);
      if (!values.value || Number.isNaN(pct) || pct <= 0 || pct > 100) next.value = 'Enter 0.01–100';
      else value = Math.round(pct * 100);
    } else {
      value = rupeesToPaise(values.value);
      if (!value) next.value = 'Enter a valid amount';
    }
    const maxAmount = values.type === 'percent' && values.maxAmount ? rupeesToPaise(values.maxAmount) : null;
    if (values.type === 'percent' && values.maxAmount && !maxAmount) next.maxAmount = 'Enter a valid amount';
    const minBillAmount = values.minBillAmount ? rupeesToPaise(values.minBillAmount) : 0;
    if (values.minBillAmount && minBillAmount === null) next.minBillAmount = 'Enter a valid amount';
    setErrors(next);
    if (Object.keys(next).length) return;

    const payload = { name: values.name.trim(), type: values.type, value, maxAmount, minBillAmount, isActive: values.isActive };
    setSaving(true);
    try {
      const saved = discount ? await billingApi.updateDiscount(discount._id, payload) : await billingApi.createDiscount(payload);
      toast.success(discount ? 'Discount updated' : 'Discount created');
      onSaved(saved);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      show
      onClose={onClose}
      preventClose={saving}
      title={discount ? 'Edit discount' : 'New discount'}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Cancel</button>
          <LoadingButton type="submit" form="discount-preset-form" loading={saving}>{discount ? 'Save' : 'Create'}</LoadingButton>
        </>
      }
    >
      <form id="discount-preset-form" onSubmit={submit} noValidate>
        <FormInput label="Name" name="name" value={values.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} placeholder="e.g. Happy hour" maxLength={60} required />
        <div className="row g-3 mb-3">
          <div className="col-6">
            <FormInput as="select" label="Type" name="type" value={values.type} onChange={(e) => set({ type: e.target.value })} className="">
              <option value="percent">Percentage</option>
              <option value="flat">Flat amount</option>
            </FormInput>
          </div>
          <div className="col-6">
            <FormInput
              label={values.type === 'percent' ? 'Percentage' : 'Amount'}
              name="value"
              prefix={values.type === 'percent' ? '%' : '₹'}
              inputMode="decimal"
              value={values.value}
              onChange={(e) => set({ value: e.target.value })}
              error={errors.value}
              className=""
              required
            />
          </div>
          {values.type === 'percent' && (
            <div className="col-6">
              <FormInput label="Maximum discount (optional)" name="maxAmount" prefix="₹" inputMode="decimal" value={values.maxAmount} onChange={(e) => set({ maxAmount: e.target.value })} error={errors.maxAmount} className="" />
            </div>
          )}
          <div className="col-6">
            <FormInput label="Minimum bill (optional)" name="minBillAmount" prefix="₹" inputMode="decimal" value={values.minBillAmount} onChange={(e) => set({ minBillAmount: e.target.value })} error={errors.minBillAmount} className="" />
          </div>
        </div>
        <SwitchInput label="Active" description="Inactive discounts cannot be applied." checked={values.isActive} onChange={(isActive) => set({ isActive })} className="mb-0" />
      </form>
    </Modal>
  );
}

/** Preset discounts (owners/managers). */
export default function DiscountsTab() {
  const { data, setData, loading, error, reload } = useFetch(() => billingApi.discounts(), []);
  const [editing, setEditing] = useState(undefined);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await billingApi.deleteDiscount(toDelete._id);
      setData((list) => list.filter((d) => d._id !== toDelete._id));
      toast.success('Discount deleted');
      setToDelete(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  let body;
  if (loading && !data) body = <div className="p-3"><LoadingSkeleton rows={3} /></div>;
  else if (error) body = <ErrorState error={error} onRetry={reload} />;
  else if (!data.length) {
    body = (
      <EmptyState
        icon={BadgePercent}
        title="No discounts yet"
        description="Create preset discounts (like Happy Hour or Staff Meal) that cashiers can apply to bills."
        action={<button type="button" className="btn btn-primary" onClick={() => setEditing(null)}><Plus size={16} aria-hidden="true" /> New discount</button>}
      />
    );
  } else {
    body = (
      <div className="table-responsive">
        <table className="table rm-table">
          <thead><tr><th>Name</th><th>Discount</th><th>Minimum bill</th><th>Status</th><th className="text-end">Actions</th></tr></thead>
          <tbody>
            {data.map((d) => (
              <tr key={d._id}>
                <td className="rm-cell-title">{d.name}</td>
                <td>{discountLabel(d)}</td>
                <td>{d.minBillAmount ? `₹${d.minBillAmount / 100}` : '—'}</td>
                <td><StatusBadge status={d.isActive ? 'active' : 'inactive'} /></td>
                <td>
                  <div className="d-flex justify-content-end gap-2">
                    <button type="button" className="btn btn-light btn-icon" onClick={() => setEditing(d)} aria-label={`Edit ${d.name}`}><Pencil size={16} /></button>
                    <button type="button" className="btn btn-light btn-icon text-danger" onClick={() => setToDelete(d)} aria-label={`Delete ${d.name}`}><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <>
      {data?.length > 0 && (
        <div className="d-flex justify-content-end mb-3">
          <button type="button" className="btn btn-primary" onClick={() => setEditing(null)}><Plus size={16} aria-hidden="true" /> New discount</button>
        </div>
      )}
      <div className="card rm-table-card"><div className="card-body">{body}</div></div>
      <DiscountFormModal
        discount={editing}
        onClose={() => setEditing(undefined)}
        onSaved={(saved) => {
          setData((list) => (list.some((d) => d._id === saved._id) ? list.map((d) => (d._id === saved._id ? saved : d)) : [...list, saved]));
          setEditing(undefined);
        }}
      />
      <ConfirmDialog
        show={Boolean(toDelete)}
        title="Delete discount?"
        message={toDelete && <><strong>{toDelete.name}</strong> will no longer be available. Bills that already use it are not affected.</>}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
