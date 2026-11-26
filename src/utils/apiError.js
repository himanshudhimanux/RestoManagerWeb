/**
 * Helpers for the API's error format:
 * { success: false, message, code?, errors?: [{ field, message }] }
 */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error?.response) {
    if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
    return 'Unable to reach the server. Check your internet connection.';
  }
  return error.response.data?.message || fallback;
}

/** Returns { fieldName: message } for inline form errors (first message per field). */
export function getFieldErrors(error) {
  const list = error?.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  return list.reduce((acc, { field, message }) => {
    if (field && !acc[field]) acc[field] = message;
    return acc;
  }, {});
}

export function getErrorCode(error) {
  return error?.response?.data?.code || null;
}
