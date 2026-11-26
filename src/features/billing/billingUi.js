import { ROLES } from '../../utils/roles';

export const BILLING_ROLES = [ROLES.OWNER, ROLES.MANAGER, ROLES.CASHIER];
export const BILLING_ADMIN_ROLES = [ROLES.OWNER, ROLES.MANAGER];

export const METHOD_LABELS = {
  cash: 'Cash',
  upi: 'UPI (counter)',
  razorpay: 'Online',
};

export const PAYMENT_STATUS = {
  captured: { label: 'Paid', tone: 'success' },
  created: { label: 'Started', tone: 'neutral' },
  failed: { label: 'Failed', tone: 'danger' },
};

export const REFUND_STATUS = {
  pending: { label: 'Refund pending', tone: 'warning' },
  processed: { label: 'Refunded', tone: 'neutral' },
  failed: { label: 'Refund failed', tone: 'danger' },
};

/** Display status for a payment row, considering refunds. */
export function paymentBadge(payment) {
  if (payment.status === 'captured' && payment.refundedAmount > 0) {
    return payment.refundedAmount >= payment.amount
      ? { label: 'Refunded', tone: 'neutral' }
      : { label: 'Partly refunded', tone: 'warning' };
  }
  return PAYMENT_STATUS[payment.status] || { label: payment.status, tone: 'neutral' };
}

export const discountLabel = (d) =>
  d.type === 'percent'
    ? `${d.value / 100}% off${d.maxAmount ? ` (max ₹${d.maxAmount / 100})` : ''}`
    : `₹${d.value / 100} off`;
