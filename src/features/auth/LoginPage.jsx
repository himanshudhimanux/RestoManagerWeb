import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from './AuthLayout';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import useAuth from '../../hooks/useAuth';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { compactErrors, validateEmail } from '../../utils/validators';
import { homePathForRole } from '../../utils/roles';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((errs) => ({ ...errs, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const validation = compactErrors({
      email: validateEmail(values.email),
      password: values.password ? '' : 'Password is required',
    });
    setErrors(validation);
    setFormError('');
    if (Object.keys(validation).length) return;

    setSubmitting(true);
    try {
      const { user } = await login({ email: values.email.trim(), password: values.password });
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      const from = location.state?.from?.pathname;
      navigate(from || homePathForRole(user.role), { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="rm-auth-title">Welcome back</h1>
      <p className="rm-text-muted mb-4">Sign in to manage your restaurant.</p>

      {formError && (
        <div className="alert alert-danger" role="alert">
          <AlertCircle size={18} className="flex-shrink-0 mt-1" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <FormInput
          label="Email address"
          name="email"
          type="email"
          value={values.email}
          onChange={handleChange}
          error={errors.email}
          autoComplete="email"
          placeholder="you@restaurant.com"
          autoFocus
          required
        />
        <FormInput
          label="Password"
          name="password"
          type="password"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
          autoComplete="current-password"
          placeholder="Enter your password"
          className="mb-2"
          required
        />
        <div className="text-end mb-4">
          <Link to="/forgot-password" className="rm-text-sm fw-medium">Forgot password?</Link>
        </div>
        <LoadingButton type="submit" className="btn btn-primary btn-lg w-100" loading={submitting} loadingText="Signing in...">
          Sign in
        </LoadingButton>
      </form>

      <p className="text-center rm-text-muted mt-4 mb-0">
        New to RestoManager? <Link to="/signup" className="fw-medium">Create a restaurant account</Link>
      </p>
    </AuthLayout>
  );
}
