import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import { subscriptionApi } from '../../api/platform.api';
import { ROLES } from '../../utils/roles';

const DAY = 24 * 60 * 60 * 1000;

/** Warns owners/managers when the trial is ending or the subscription needs payment. */
export default function SubscriptionBanner() {
  const { user } = useAuth();
  const isAdmin = [ROLES.OWNER, ROLES.MANAGER].includes(user.role);
  const { data } = useFetch(() => (isAdmin ? subscriptionApi.status() : Promise.resolve(null)), [isAdmin]);
  if (!data) return null;

  const daysLeft = (date) => Math.max(0, Math.ceil((new Date(date) - Date.now()) / DAY));
  let message = null;
  let tone = 'warning';
  if (data.status === 'trialing' && data.trialEndsAt && daysLeft(data.trialEndsAt) <= 3) {
    const d = daysLeft(data.trialEndsAt);
    message = `Your free trial ends ${d === 0 ? 'today' : `in ${d} day${d === 1 ? '' : 's'}`}. Choose a plan to keep taking QR orders.`;
  } else if (data.status === 'past_due') {
    message = 'Your subscription has ended. Renew now: customer ordering stops when the grace period ends.';
  } else if (data.status === 'expired' || data.status === 'cancelled') {
    tone = 'danger';
    message = 'Your subscription is inactive, so customers cannot order from table QR codes. Renew to resume.';
  }
  if (!message) return null;

  return (
    <div className={`alert alert-${tone} d-flex align-items-center flex-wrap gap-2`} role="status">
      <AlertTriangle size={18} className="flex-shrink-0" aria-hidden="true" />
      <span className="flex-grow-1">{message}</span>
      {user.role === ROLES.OWNER && <Link to="/admin/subscription" className="btn btn-sm btn-primary">View plans</Link>}
    </div>
  );
}
