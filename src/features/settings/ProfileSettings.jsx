import { useState } from 'react';
import toast from 'react-hot-toast';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import ImageUploader from '../../components/common/ImageUploader';
import useAuth from '../../hooks/useAuth';
import { restaurantApi } from '../../api/restaurant.api';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { compactErrors, validateEmail, validateRequired } from '../../utils/validators';

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

function toForm(r) {
  return {
    name: r.name || '',
    legalName: r.legalName || '',
    email: r.email || '',
    phone: r.phone || '',
    gstin: r.gstin || '',
    line1: r.address?.line1 || '',
    line2: r.address?.line2 || '',
    city: r.address?.city || '',
    state: r.address?.state || '',
    pincode: r.address?.pincode || '',
  };
}

function validate(v) {
  return compactErrors({
    name: validateRequired(v.name, 'Restaurant name', { min: 2, max: 100 }),
    email: v.email.trim() ? validateEmail(v.email) : '',
    phone: v.phone.trim() && !/^[0-9+\-\s()]{6,20}$/.test(v.phone.trim()) ? 'Enter a valid phone number' : '',
    gstin: v.gstin.trim() && !GSTIN_RE.test(v.gstin.trim().toUpperCase()) ? 'Enter a valid 15-character GSTIN' : '',
    pincode: v.pincode.trim() && !/^\d{6}$/.test(v.pincode.trim()) ? 'Enter a valid 6-digit PIN code' : '',
  });
}

export default function ProfileSettings({ restaurant, onSaved }) {
  const { updateRestaurant } = useAuth();
  const [values, setValues] = useState(() => toForm(restaurant));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((errs) => ({ ...errs, [name]: '' }));
  };

  const applyRestaurant = (updated) => {
    onSaved(updated);
    updateRestaurant(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const validation = validate(values);
    setErrors(validation);
    if (Object.keys(validation).length) return;

    setSaving(true);
    try {
      const t = (s) => s.trim();
      const updated = await restaurantApi.updateProfile({
        name: t(values.name),
        legalName: t(values.legalName),
        email: t(values.email),
        phone: t(values.phone),
        gstin: t(values.gstin).toUpperCase(),
        address: {
          line1: t(values.line1),
          line2: t(values.line2),
          city: t(values.city),
          state: t(values.state),
          pincode: t(values.pincode),
        },
      });
      applyRestaurant(updated);
      setValues(toForm(updated));
      toast.success('Restaurant profile saved');
    } catch (err) {
      // Server field names use "address.city"; the form uses "city".
      const fieldErrors = Object.fromEntries(
        Object.entries(getFieldErrors(err)).map(([k, m]) => [k.replace(/^address\./, ''), m]),
      );
      setErrors(fieldErrors);
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rm-settings-grid with-aside">
      <div className="card align-self-start">
        <div className="card-body">
          <h2 className="rm-card-title mb-3">Branding</h2>
          <ImageUploader
            label="Logo"
            value={restaurant.logoUrl}
            aspect="1 / 1"
            previewWidth={300}
            hint="Square image works best. Shown on the menu, QR cards and invoices."
            onUpload={async (file) => applyRestaurant(await restaurantApi.uploadImage('logo', file))}
            onRemove={async () => applyRestaurant(await restaurantApi.removeImage('logo'))}
          />
          <hr className="my-4" />
          <ImageUploader
            label="Cover image"
            value={restaurant.coverImageUrl}
            aspect="16 / 9"
            previewWidth={600}
            hint="Wide image shown at the top of your digital menu."
            onUpload={async (file) => applyRestaurant(await restaurantApi.uploadImage('cover', file))}
            onRemove={async () => applyRestaurant(await restaurantApi.removeImage('cover'))}
          />
        </div>
      </div>

      <form className="card" onSubmit={handleSubmit} noValidate>
        <div className="card-body">
          <h2 className="rm-card-title mb-3">Restaurant details</h2>
          <div className="row g-3">
            <div className="col-12 col-md-6">
              <FormInput label="Restaurant name" name="name" value={values.name} onChange={handleChange} error={errors.name} className="" required />
            </div>
            <div className="col-12 col-md-6">
              <FormInput
                label="Legal / business name"
                name="legalName"
                value={values.legalName}
                onChange={handleChange}
                error={errors.legalName}
                hint="Printed on invoices."
                className=""
              />
            </div>
            <div className="col-12 col-md-6">
              <FormInput label="Contact email" name="email" type="email" value={values.email} onChange={handleChange} error={errors.email} autoComplete="email" className="" />
            </div>
            <div className="col-12 col-md-6">
              <FormInput label="Contact phone" name="phone" type="tel" value={values.phone} onChange={handleChange} error={errors.phone} autoComplete="tel" className="" />
            </div>
            <div className="col-12 col-md-6">
              <FormInput
                label="GSTIN"
                name="gstin"
                value={values.gstin}
                onChange={(e) => handleChange({ target: { name: 'gstin', value: e.target.value.toUpperCase() } })}
                error={errors.gstin}
                hint="Leave empty if your restaurant is not GST-registered."
                maxLength={15}
                placeholder="e.g. 27AAPFU0939F1ZV"
                className=""
              />
            </div>
          </div>

          <h2 className="rm-card-title mt-4 mb-3">Address</h2>
          <div className="row g-3">
            <div className="col-12">
              <FormInput label="Address line 1" name="line1" value={values.line1} onChange={handleChange} error={errors.line1} autoComplete="address-line1" className="" />
            </div>
            <div className="col-12">
              <FormInput label="Address line 2" name="line2" value={values.line2} onChange={handleChange} error={errors.line2} autoComplete="address-line2" className="" />
            </div>
            <div className="col-12 col-md-5">
              <FormInput label="City" name="city" value={values.city} onChange={handleChange} error={errors.city} autoComplete="address-level2" className="" />
            </div>
            <div className="col-12 col-md-4">
              <FormInput label="State" name="state" value={values.state} onChange={handleChange} error={errors.state} autoComplete="address-level1" className="" />
            </div>
            <div className="col-12 col-md-3">
              <FormInput
                label="PIN code"
                name="pincode"
                inputMode="numeric"
                maxLength={6}
                value={values.pincode}
                onChange={(e) => handleChange({ target: { name: 'pincode', value: e.target.value.replace(/\D/g, '') } })}
                error={errors.pincode}
                autoComplete="postal-code"
                className=""
              />
            </div>
          </div>
        </div>
        <div className="card-footer bg-transparent d-flex justify-content-end py-3">
          <LoadingButton type="submit" loading={saving} loadingText="Saving...">Save changes</LoadingButton>
        </div>
      </form>
    </div>
  );
}
