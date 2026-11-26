import { useState } from 'react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import useAuth from '../../hooks/useAuth';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { compactErrors, validateNewPassword } from '../../utils/validators';

const INITIAL = { currentPassword: '', newPassword: '', confirmPassword: '' };

export default function ChangePasswordPage() {
  const { changePassword } = useAuth();
  const [values, setValues] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((errs) => ({ ...errs, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    let newPasswordError = validateNewPassword(values.newPassword);
    if (!newPasswordError && values.newPassword === values.currentPassword) {
      newPasswordError = 'New password must be different from the current password';
    }
    const validation = compactErrors({
      currentPassword: values.currentPassword ? '' : 'Current password is required',
      newPassword: newPasswordError,
      confirmPassword: values.confirmPassword === values.newPassword && values.confirmPassword ? '' : 'Passwords do not match',
    });
    setErrors(validation);
    if (Object.keys(validation).length) return;

    setSubmitting(true);
    try {
      await changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      toast.success('Password changed. Other devices have been signed out.');
      setValues(INITIAL);
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader title="Change Password" subtitle="Changing your password signs you out on all other devices." />
      <div className="row">
        <div className="col-12 col-lg-7 col-xl-5">
          <div className="card">
            <div className="card-body">
              <form onSubmit={handleSubmit} noValidate>
                <FormInput
                  label="Current password"
                  name="currentPassword"
                  type="password"
                  value={values.currentPassword}
                  onChange={handleChange}
                  error={errors.currentPassword}
                  autoComplete="current-password"
                  required
                />
                <FormInput
                  label="New password"
                  name="newPassword"
                  type="password"
                  value={values.newPassword}
                  onChange={handleChange}
                  error={errors.newPassword}
                  hint="At least 8 characters, with a letter and a number."
                  autoComplete="new-password"
                  required
                />
                <FormInput
                  label="Confirm new password"
                  name="confirmPassword"
                  type="password"
                  value={values.confirmPassword}
                  onChange={handleChange}
                  error={errors.confirmPassword}
                  autoComplete="new-password"
                  className="mb-4"
                  required
                />
                <LoadingButton type="submit" loading={submitting} loadingText="Updating...">
                  Update password
                </LoadingButton>
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
