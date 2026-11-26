import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import AuthLayout from './AuthLayout';
import FormInput from '../../components/common/FormInput';
import LoadingButton from '../../components/common/LoadingButton';
import { authApi } from '../../api/auth.api';
import { getErrorMessage } from '../../utils/apiError';
import { validateEmail } from '../../utils/validators';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const problem = validateEmail(email);
    setError(problem);
    if (problem) return;
    setSubmitting(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      {sent ? (
        <div className="text-center">
          <span className="rm-empty-icon" aria-hidden="true"><MailCheck size={26} /></span>
          <h1 className="rm-auth-title">Check your email</h1>
          <p className="rm-text-muted">
            If an account exists for <strong>{email.trim()}</strong>, we have sent a link to reset the password. The link expires in 1 hour.
          </p>
          <Link to="/login" className="btn btn-primary mt-2">Back to sign in</Link>
        </div>
      ) : (
        <>
          <h1 className="rm-auth-title">Forgot your password?</h1>
          <p className="rm-text-muted mb-4">Enter your email and we&apos;ll send you a link to choose a new one.</p>
          <form onSubmit={submit} noValidate>
            <FormInput
              label="Email address"
              name="email"
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(''); }}
              error={error}
              autoComplete="email"
              autoFocus
              className="mb-4"
              required
            />
            <LoadingButton type="submit" className="btn btn-primary btn-lg w-100" loading={submitting} loadingText="Sending...">
              Send reset link
            </LoadingButton>
          </form>
          <p className="text-center rm-text-muted mt-4 mb-0"><Link to="/login">Back to sign in</Link></p>
        </>
      )}
    </AuthLayout>
  );
}
