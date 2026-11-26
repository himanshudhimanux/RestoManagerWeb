// Client-side checks mirror server/src/validators/common.js for instant feedback.
// The server still validates every request.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^[6-9]\d{9}$/;

export function validateEmail(value) {
  if (!value.trim()) return 'Email is required';
  if (!EMAIL_RE.test(value.trim())) return 'Enter a valid email address';
  return '';
}

export function validateMobile(value) {
  if (!value.trim()) return 'Mobile number is required';
  if (!MOBILE_RE.test(value.trim())) return 'Enter a valid 10-digit mobile number';
  return '';
}

export function validateNewPassword(value) {
  if (!value) return 'Password is required';
  if (value.length < 8) return 'Password must be at least 8 characters';
  if (value.length > 72) return 'Password must be at most 72 characters';
  if (!/[A-Za-z]/.test(value)) return 'Password must contain at least one letter';
  if (!/\d/.test(value)) return 'Password must contain at least one number';
  return '';
}

export function validateRequired(value, label, { min = 1, max } = {}) {
  const v = value.trim();
  if (!v) return `${label} is required`;
  if (v.length < min) return `${label} must be at least ${min} characters`;
  if (max && v.length > max) return `${label} must be at most ${max} characters`;
  return '';
}

/** Removes empty messages: returns {} when the form is valid. */
export function compactErrors(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}
