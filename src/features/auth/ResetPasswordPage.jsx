import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Link2Off } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from './AuthLayout';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import FullPageLoader from '../../components/common/FullPageLoader';
import EmptyState from '../../components/common/EmptyState';
import useFetch from '../../hooks/useFetch';
import { authApi } from '../../api/auth.api';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { compactErrors, validateNewPassword } from '../../utils/validators';

/** Handles both staff invites ("set your password") and password resets. */
export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const { data: info, loading, error } = useFetch(() => authApi.checkPasswordToken(token), [token]);
  const [values, setValues] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading && !info) return <FullPageLoader />;

  if (error) {
    return (
      <AuthLayout>
        <EmptyState
          icon={Link2Off}
          title="This link can't be used"
          description={getErrorMessage(error)}
          action={<Link to="/forgot-password" className="btn btn-primary">Request a new link</Link>}
        />
      </AuthLayout>
    );
  }

  const isInvite = info.purpose === 'invite';

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const validation = compactErrors({
      password: validateNewPassword(values.password),
      confirm: values.confirm === values.password && values.confirm ? '' : 'Passwords do not match',
    });
    setErrors(validation);
    setFormError('');
    if (Object.keys(validation).length) return;
    setSubmitting(true);
    try {
      const res = await authApi.resetPassword({ token, password: values.password });
      toast.success(res.message);
      navigate('/login', { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="rm-auth-title">{isInvite ? `Welcome, ${info.name.split(' ')[0]}!` : 'Choose a new password'}</h1>
      <p className="rm-text-muted mb-4">
        {isInvite
          ? `Set a password for ${info.email}${info.restaurantName ? ` to join ${info.restaurantName}` : ''}.`
          : `For ${info.email}. You'll be signed out on all devices.`}
      </p>
      {formError && (
        <div className="alert alert-danger" role="alert">
          <AlertCircle size={18} className="flex-shrink-0 mt-1" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}
      <form onSubmit={submit} noValidate>
        <FormInput
          label="New password"
          name="password"
          type="password"
          value={values.password}
          onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
          error={errors.password}
          hint="At least 8 characters, with a letter and a number."
          autoComplete="new-password"
          autoFocus
          required
        />
        <FormInput
          label="Confirm password"
          name="confirm"
          type="password"
          value={values.confirm}
          onChange={(e) => setValues((v) => ({ ...v, confirm: e.target.value }))}
          error={errors.confirm}
          autoComplete="new-password"
          className="mb-4"
          required
        />
        <LoadingButton type="submit" className="btn btn-primary btn-lg w-100" loading={submitting} loadingText="Saving...">
          {isInvite ? 'Set password' : 'Reset password'}
        </LoadingButton>
      </form>
    </AuthLayout>
  );
}
