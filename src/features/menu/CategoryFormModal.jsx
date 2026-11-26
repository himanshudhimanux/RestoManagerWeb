import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../components/common/Modal';
import FormInput from '../../components/common/FormInput';
import SwitchInput from '../../components/common/SwitchInput';
import LoadingButton from '../../components/common/LoadingButton';
import ImageUploader from '../../components/common/ImageUploader';
import { categoryApi } from '../../api/menu.api';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { compactErrors, validateRequired } from '../../utils/validators';

/**
 * Add / edit a category. After creating, the modal switches to edit mode so
 * an image can be added (images attach to an existing category).
 */
export default function CategoryFormModal({ show, category, onClose, onSaved }) {
  const [current, setCurrent] = useState(category);
  const [values, setValues] = useState({ name: '', description: '', isActive: true });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(current);

  useEffect(() => {
    if (!show) return;
    setCurrent(category);
    setValues(
      category
        ? { name: category.name, description: category.description || '', isActive: category.isActive }
        : { name: '', description: '', isActive: true },
    );
    setErrors({});
  }, [show, category]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((errs) => ({ ...errs, [name]: '' }));
  };

  const applySaved = (saved) => {
    setCurrent(saved);
    onSaved(saved);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const validation = compactErrors({
      name: validateRequired(values.name, 'Category name', { min: 2, max: 60 }),
      description: values.description.trim().length > 300 ? 'Description must be at most 300 characters' : '',
    });
    setErrors(validation);
    if (Object.keys(validation).length) return;

    const payload = { name: values.name.trim(), description: values.description.trim(), isActive: values.isActive };
    setSaving(true);
    try {
      if (isEdit) {
        applySaved(await categoryApi.update(current._id, payload));
        toast.success('Category updated');
        onClose();
      } else {
        applySaved(await categoryApi.create(payload));
        toast.success('Category added. You can add an image now.');
      }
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
      title={isEdit ? 'Edit category' : 'Add category'}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>
            {isEdit && !category ? 'Done' : 'Cancel'}
          </button>
          <LoadingButton type="submit" form="category-form" loading={saving}>
            {isEdit ? 'Save changes' : 'Add category'}
          </LoadingButton>
        </>
      }
    >
      <div className="row g-4">
        <div className="col-12 col-md-7">
          <form id="category-form" onSubmit={handleSubmit} noValidate>
            <FormInput
              label="Category name"
              name="name"
              value={values.name}
              onChange={handleChange}
              error={errors.name}
              placeholder="e.g. Starters"
              maxLength={60}
              required
            />
            <FormInput
              as="textarea"
              label="Description (optional)"
              name="description"
              value={values.description}
              onChange={handleChange}
              error={errors.description}
              maxLength={300}
              hint="Shown under the category name on the menu."
            />
            <SwitchInput
              label="Show on menu"
              description="Hidden categories and their products are not shown to customers."
              checked={values.isActive}
              onChange={(isActive) => setValues((v) => ({ ...v, isActive }))}
              className="mb-0"
            />
          </form>
        </div>
        <div className="col-12 col-md-5">
          <ImageUploader
            label="Category image"
            value={current?.imageUrl}
            aspect="4 / 3"
            disabled={!isEdit}
            disabledMessage="Save the category first to add an image"
            onUpload={async (file) => applySaved(await categoryApi.uploadImage(current._id, file))}
            onRemove={async () => applySaved(await categoryApi.removeImage(current._id))}
          />
        </div>
      </div>
    </Modal>
  );
}
