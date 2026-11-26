import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../components/common/Modal';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import { tableApi } from '../../api/table.api';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { compactErrors } from '../../utils/validators';

const MAX = 100;
const INITIAL = { prefix: '', from: '1', to: '10', capacity: '4' };

function validate(v) {
  const from = Number(v.from);
  const to = Number(v.to);
  const capacity = Number(v.capacity);
  return compactErrors({
    prefix: !/^[A-Za-z0-9-]{0,5}$/.test(v.prefix.trim()) ? 'Up to 5 letters, numbers or "-"' : '',
    from: !Number.isInteger(from) || from < 1 || from > 999 ? 'Enter 1–999' : '',
    to: !Number.isInteger(to) || to < 1 || to > 999
      ? 'Enter 1–999'
      : to < from
        ? 'Must be ≥ "From"'
        : to - from >= MAX
          ? `Max ${MAX} at a time`
          : '',
    capacity: !Number.isInteger(capacity) || capacity < 1 || capacity > 50 ? 'Enter 1–50' : '',
  });
}

export default function BulkTablesModal({ show, onClose, onCreated }) {
  const [values, setValues] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (show) {
      setValues(INITIAL);
      setErrors({});
    }
  }, [show]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((errs) => ({ ...errs, [name]: '' }));
  };

  const preview = (() => {
    if (Object.keys(validate(values)).length) return null;
    const p = values.prefix.trim();
    const count = Number(values.to) - Number(values.from) + 1;
    return `Creates ${p}${values.from}${count > 1 ? ` to ${p}${values.to}` : ''} — ${count} table${count === 1 ? '' : 's'}.`;
  })();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const validation = validate(values);
    setErrors(validation);
    if (Object.keys(validation).length) return;

    setSaving(true);
    try {
      const tables = await tableApi.bulkCreate({
        prefix: values.prefix.trim(),
        from: Number(values.from),
        to: Number(values.to),
        capacity: Number(values.capacity),
      });
      toast.success(`${tables.length} tables added`);
      onCreated(tables);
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
      title="Add multiple tables"
      subtitle="Quickly set up numbered tables, each with its own QR code."
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Cancel</button>
          <LoadingButton type="submit" form="bulk-table-form" loading={saving}>Add tables</LoadingButton>
        </>
      }
    >
      <form id="bulk-table-form" onSubmit={handleSubmit} noValidate>
        <div className="row g-3">
          <div className="col-12 col-sm-4">
            <FormInput label="Prefix (optional)" name="prefix" value={values.prefix} onChange={handleChange} error={errors.prefix} placeholder="e.g. T" maxLength={5} className="" />
          </div>
          <div className="col-6 col-sm-4">
            <FormInput label="From" name="from" type="number" inputMode="numeric" min="1" max="999" value={values.from} onChange={handleChange} error={errors.from} className="" required />
          </div>
          <div className="col-6 col-sm-4">
            <FormInput label="To" name="to" type="number" inputMode="numeric" min="1" max="999" value={values.to} onChange={handleChange} error={errors.to} className="" required />
          </div>
          <div className="col-6 col-sm-4">
            <FormInput label="Seats per table" name="capacity" type="number" inputMode="numeric" min="1" max="50" value={values.capacity} onChange={handleChange} error={errors.capacity} className="" required />
          </div>
        </div>
        {preview && <p className="rm-text-muted mt-3 mb-0" aria-live="polite">{preview}</p>}
      </form>
    </Modal>
  );
}
