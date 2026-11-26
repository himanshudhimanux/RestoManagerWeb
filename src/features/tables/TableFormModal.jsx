import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../components/common/Modal';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import { tableApi } from '../../api/table.api';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { compactErrors } from '../../utils/validators';

const NUMBER_RE = /^[A-Za-z0-9][A-Za-z0-9 \-/]*$/;

function validate(v) {
  const capacity = Number(v.capacity);
  return compactErrors({
    number: !v.number.trim()
      ? 'Table number is required'
      : v.number.trim().length > 10
        ? 'Table number must be at most 10 characters'
        : !NUMBER_RE.test(v.number.trim())
          ? 'Use letters, numbers, spaces, "-" or "/"'
          : '',
    name: v.name.trim().length > 50 ? 'Table name must be at most 50 characters' : '',
    capacity: !Number.isInteger(capacity) || capacity < 1 || capacity > 50 ? 'Capacity must be between 1 and 50' : '',
  });
}

/** Add or edit a single table. `table` = null for "add". */
export default function TableFormModal({ show, table, onClose, onSaved }) {
  const isEdit = Boolean(table);
  const [values, setValues] = useState({ number: '', name: '', capacity: '4' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!show) return;
    setValues(table ? { number: table.number, name: table.name || '', capacity: String(table.capacity) } : { number: '', name: '', capacity: '4' });
    setErrors({});
  }, [show, table]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((errs) => ({ ...errs, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const validation = validate(values);
    setErrors(validation);
    if (Object.keys(validation).length) return;

    const payload = { number: values.number.trim(), name: values.name.trim(), capacity: Number(values.capacity) };
    setSaving(true);
    try {
      const saved = isEdit ? await tableApi.update(table._id, payload) : await tableApi.create(payload);
      toast.success(isEdit ? 'Table updated' : `Table ${saved.number} added`);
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
      show={show}
      onClose={onClose}
      preventClose={saving}
      title={isEdit ? `Edit table ${table.number}` : 'Add table'}
      subtitle={isEdit ? null : 'A unique QR code is created automatically.'}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Cancel</button>
          <LoadingButton type="submit" form="table-form" loading={saving}>{isEdit ? 'Save changes' : 'Add table'}</LoadingButton>
        </>
      }
    >
      <form id="table-form" onSubmit={handleSubmit} noValidate>
        <div className="row g-3">
          <div className="col-7">
            <FormInput
              label="Table number"
              name="number"
              value={values.number}
              onChange={handleChange}
              error={errors.number}
              placeholder="e.g. 5 or T5"
              maxLength={10}
              hint="Printed on the QR card."
              className=""
              required
            />
          </div>
          <div className="col-5">
            <FormInput
              label="Seats"
              name="capacity"
              type="number"
              inputMode="numeric"
              min="1"
              max="50"
              value={values.capacity}
              onChange={handleChange}
              error={errors.capacity}
              className=""
              required
            />
          </div>
          <div className="col-12">
            <FormInput
              label="Table name (optional)"
              name="name"
              value={values.name}
              onChange={handleChange}
              error={errors.name}
              placeholder="e.g. Window side, Rooftop"
              maxLength={50}
              className=""
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
