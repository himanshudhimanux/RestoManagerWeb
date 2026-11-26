import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from './AuthLayout';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import useAuth from '../../hooks/useAuth';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import {
  compactErrors,
  validateEmail,
  validateMobile,
  validateNewPassword,
  validateRequired,
} from '../../utils/validators';

const INITIAL = { restaurantName: '', ownerName: '', email: '', mobile: '', password: '', confirmPassword: '' };

function validate(values) {
  return compactErrors({
    restaurantName: validateRequired(values.restaurantName, 'Restaurant name', { min: 2, max: 100 }),
    ownerName: validateRequired(values.ownerName, 'Your name', { min: 2, max: 80 }),
    email: validateEmail(values.email),
    mobile: validateMobile(values.mobile),
    password: validateNewPassword(values.password),
    confirmPassword:
      values.confirmPassword !== values.password || !values.confirmPassword ? 'Passwords do not match' : '',
  });
}

export default function SignupPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name } = e.target;
    // Mobile: digits only, max 10.
    const value = name === 'mobile' ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((errs) => ({ ...errs, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const validation = validate(values);
    setErrors(validation);
    setFormError('');
    if (Object.keys(validation).length) return;

    setSubmitting(true);
    try {
      const { restaurant } = await register({
        restaurantName: values.restaurantName.trim(),
        ownerName: values.ownerName.trim(),
        email: values.email.trim(),
        mobile: values.mobile.trim(),
        password: values.password,
      });
      toast.success(`${restaurant.name} is ready. Welcome aboard!`);
      navigate('/admin', { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="rm-auth-title">Create your restaurant account</h1>
      <p className="rm-text-muted mb-4">Start managing orders, tables and menus in minutes.</p>

      {formError && (
        <div className="alert alert-danger" role="alert">
          <AlertCircle size={18} className="flex-shrink-0 mt-1" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <FormInput
          label="Restaurant name"
          name="restaurantName"
          value={values.restaurantName}
          onChange={handleChange}
          error={errors.restaurantName}
          autoComplete="organization"
          placeholder="e.g. Spice Garden"
          autoFocus
          required
        />
        <FormInput
          label="Your name"
          name="ownerName"
          value={values.ownerName}
          onChange={handleChange}
          error={errors.ownerName}
          autoComplete="name"
          placeholder="Full name"
          required
        />
        <div className="row g-3 mb-3">
          <div className="col-12 col-sm-6">
            <FormInput
              label="Email address"
              name="email"
              type="email"
              value={values.email}
              onChange={handleChange}
              error={errors.email}
              autoComplete="email"
              placeholder="you@restaurant.com"
              className=""
              required
            />
          </div>
          <div className="col-12 col-sm-6">
            <FormInput
              label="Mobile number"
              name="mobile"
              type="tel"
              inputMode="numeric"
              prefix="+91"
              value={values.mobile}
              onChange={handleChange}
              error={errors.mobile}
              autoComplete="tel-national"
              placeholder="98765 43210"
              className=""
              required
            />
          </div>
        </div>
        <FormInput
          label="Password"
          name="password"
          type="password"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
          hint="At least 8 characters, with a letter and a number."
          autoComplete="new-password"
          required
        />
        <FormInput
          label="Confirm password"
          name="confirmPassword"
          type="password"
          value={values.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
          autoComplete="new-password"
          className="mb-4"
          required
        />
        <LoadingButton
          type="submit"
          className="btn btn-primary btn-lg w-100"
          loading={submitting}
          loadingText="Creating account..."
        >
          Create account
        </LoadingButton>
      </form>

      <p className="text-center rm-text-muted mt-4 mb-0">
        Already have an account? <Link to="/login" className="fw-medium">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
