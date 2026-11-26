import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import { useCustomer } from './CustomerContext';
import { customerApi } from '../../api/customer.api';
import { imageUrl } from '../../utils/image';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { compactErrors, validateMobile, validateRequired } from '../../utils/validators';

/** Screen 1 (DESIGN.md §12): name + mobile before viewing the menu. */
export default function WelcomePage({ info }) {
  const { qrToken, startSession } = useCustomer();
  const [values, setValues] = useState({ name: '', mobile: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { restaurant, table } = info;

  const handleChange = (e) => {
    const { name } = e.target;
    const value = name === 'mobile' ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((errs) => ({ ...errs, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const validation = compactErrors({
      name: validateRequired(values.name, 'Your name', { min: 2, max: 80 }),
      mobile: validateMobile(values.mobile),
    });
    setErrors(validation);
    setFormError('');
    if (Object.keys(validation).length) return;

    setSubmitting(true);
    try {
      const data = await customerApi.startSession(qrToken, { name: values.name.trim(), mobile: values.mobile });
      startSession(data);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <div className="rm-welcome">
      {restaurant.coverImageUrl && (
        <img className="rm-welcome-cover" src={imageUrl(restaurant.coverImageUrl, { width: 800, height: 360 })} alt="" />
      )}
      <div className="rm-welcome-card">
        <div className="text-center mb-4">
          {restaurant.logoUrl ? (
            <img className="rm-welcome-logo" src={imageUrl(restaurant.logoUrl, { width: 160, height: 160 })} alt={`${restaurant.name} logo`} />
          ) : (
            <span className="rm-welcome-logo rm-cust-logo-fallback" aria-hidden="true">{restaurant.name.charAt(0)}</span>
          )}
          <div className="rm-cust-title mt-3">{restaurant.name}</div>
          <span className="rm-badge rm-badge-primary mt-2">Table {table.number}{table.name ? ` · ${table.name}` : ''}</span>
        </div>

        <h1 className="rm-auth-title text-center">Welcome! Let&apos;s get started.</h1>
        <p className="rm-text-muted text-center mb-4">Tell us who&apos;s ordering so we can serve you right.</p>

        {formError && (
          <div className="alert alert-danger" role="alert">
            <AlertCircle size={18} className="flex-shrink-0 mt-1" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <FormInput
            label="Your Name"
            name="name"
            value={values.name}
            onChange={handleChange}
            error={errors.name}
            autoComplete="name"
            placeholder="Enter your name"
            maxLength={80}
            required
          />
          <FormInput
            label="Mobile Number"
            name="mobile"
            type="tel"
            inputMode="numeric"
            prefix="+91"
            value={values.mobile}
            onChange={handleChange}
            error={errors.mobile}
            autoComplete="tel-national"
            placeholder="10-digit mobile number"
            className="mb-4"
            required
          />
          <LoadingButton type="submit" className="btn btn-primary btn-lg w-100" loading={submitting} loadingText="Opening menu...">
            View Menu
          </LoadingButton>
        </form>
        <p className="rm-text-sm rm-text-muted text-center mt-3 mb-0">
          Your details are shared only with {restaurant.name} for your order.
        </p>
      </div>
    </div>
  );
}
