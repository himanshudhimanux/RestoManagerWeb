import { useState } from 'react';
import { CheckCircle2, Crown } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingButton from '../../components/common/LoadingButton';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import { SUBSCRIPTION_META, subscriptionApi } from '../../api/platform.api';
import { formatINR } from '../../utils/money';
import { formatDateTime } from '../../utils/time';
import loadScript from '../../utils/loadScript';
import { getErrorMessage } from '../../utils/apiError';
import { ROLES } from '../../utils/roles';

const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

function UsageRow({ label, used, limit }) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="mb-3">
      <div className="d-flex justify-content-between rm-text-sm mb-1">
        <span>{label}</span>
        <span className="fw-semibold">{used} / {limit ?? 'Unlimited'}</span>
      </div>
      {limit && (
        <div className="rm-occupancy" role="img" aria-label={`${used} of ${limit} ${label.toLowerCase()} used`}>
          <span style={{ width: `${pct}%`, background: pct >= 100 ? 'var(--rm-danger)' : undefined }} />
        </div>
      )}
    </div>
  );
}

export default function SubscriptionPage() {
  const { user } = useAuth();
  const isOwner = user.role === ROLES.OWNER;
  const { data, setData, loading, error, reload } = useFetch(() => subscriptionApi.get(), []);
  const [cycle, setCycle] = useState('monthly');
  const [paying, setPaying] = useState(null);

  if (loading && !data) return <LoadingSkeleton rows={5} height={80} />;
  if (error) return <div className="card"><div className="card-body"><ErrorState error={error} onRetry={reload} /></div></div>;

  const { subscription: sub, usage, plans, payments, supportEmail } = data;
  const meta = SUBSCRIPTION_META[sub.status];

  const choose = async (plan) => {
    setPaying(plan._id);
    try {
      const checkout = await subscriptionApi.checkout({ planId: plan._id, billingCycle: cycle });
      if (checkout.free) {
        toast.success('Plan activated');
        setPaying(null);
        reload();
        return;
      }
      await loadScript(CHECKOUT_SRC);
      const rzp = new window.Razorpay({
        key: checkout.keyId,
        order_id: checkout.razorpayOrderId,
        amount: checkout.amount,
        currency: checkout.currency,
        name: 'RestoManager',
        description: checkout.description,
        prefill: checkout.prefill,
        theme: { color: '#EA580C' },
        handler: async (response) => {
          try {
            const result = await subscriptionApi.verify({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            toast.success(result.message);
            setData((d) => ({ ...d, subscription: result.subscription }));
            reload();
          } catch (err) {
            toast.error(getErrorMessage(err));
          } finally {
            setPaying(null);
          }
        },
        modal: { ondismiss: () => setPaying(null) },
      });
      rzp.on('payment.failed', (resp) => toast.error(resp?.error?.description || 'Payment failed'));
      rzp.open();
    } catch (err) {
      toast.error(err.response ? getErrorMessage(err) : err.message);
      setPaying(null);
    }
  };

  return (
    <>
      <PageHeader title="Subscription" subtitle="Your RestoManager plan, usage and payments." />

      <div className="row g-4 mb-4">
        <div className="col-12 col-xl-7">
          <div className="card h-100">
            <div className="card-body">
              <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
                <div>
                  <div className="rm-text-muted">Current plan</div>
                  <div className="rm-metric">{sub.plan?.name || 'Free trial'}</div>
                </div>
                <StatusBadge status={sub.status} label={meta.label} tone={meta.tone} />
              </div>
              {sub.status === 'trialing' && <p className="mb-1">Trial ends on <strong>{fmtDate(sub.trialEndsAt)}</strong>.</p>}
              {['active', 'past_due'].includes(sub.status) && (
                <p className="mb-1">
                  {sub.billingCycle === 'yearly' ? 'Yearly' : 'Monthly'} plan · {sub.status === 'active' ? 'renews' : 'ended'} on{' '}
                  <strong>{fmtDate(sub.currentPeriodEnd)}</strong>.
                  {sub.status === 'past_due' && ' Customer ordering stops when the grace period ends.'}
                </p>
              )}
              {['expired', 'cancelled'].includes(sub.status) && (
                <p className="text-danger mb-1">Customers cannot order from table QR codes until you choose a plan.</p>
              )}
              {supportEmail && <p className="rm-text-sm rm-text-muted mb-0 mt-2">Questions about billing? Email {supportEmail}.</p>}
            </div>
          </div>
        </div>
        <div className="col-12 col-xl-5">
          <div className="card h-100">
            <div className="card-body">
              <h2 className="rm-card-title mb-3">Usage</h2>
              <UsageRow label="Tables" used={usage.tables} limit={sub.plan?.limits?.maxTables} />
              <UsageRow label="Menu products" used={usage.products} limit={sub.plan?.limits?.maxProducts} />
              <UsageRow label="Staff accounts" used={usage.staff} limit={sub.plan?.limits?.maxStaff} />
            </div>
          </div>
        </div>
      </div>

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h2 className="rm-section-title mb-0">Plans</h2>
        <div className="rm-segmented" role="group" aria-label="Billing cycle">
          <button type="button" className={cycle === 'monthly' ? 'active' : ''} onClick={() => setCycle('monthly')}>Monthly</button>
          <button type="button" className={cycle === 'yearly' ? 'active' : ''} onClick={() => setCycle('yearly')}>Yearly</button>
        </div>
      </div>

      {plans.length === 0 ? (
        <div className="card mb-4"><div className="card-body"><EmptyState icon={Crown} title="No plans available yet" description="Plans will appear here once the platform publishes them." /></div></div>
      ) : (
        <div className="row g-3 mb-4">
          {plans.map((plan) => {
            const price = cycle === 'yearly' ? plan.priceYearly : plan.priceMonthly;
            const isCurrent = String(sub.planId) === String(plan._id) && ['active', 'past_due'].includes(sub.status);
            const limits = [
              ['tables', plan.limits?.maxTables],
              ['menu products', plan.limits?.maxProducts],
              ['staff accounts', plan.limits?.maxStaff],
            ];
            return (
              <div key={plan._id} className="col-12 col-md-6 col-xl-4">
                <div className={`card h-100 rm-plan-card${isCurrent ? ' is-current' : ''}`}>
                  <div className="card-body d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-start">
                      <h3 className="rm-card-title mb-1">{plan.name}</h3>
                      {isCurrent && <span className="rm-badge rm-badge-primary">Current</span>}
                    </div>
                    {plan.description && <p className="rm-text-muted rm-text-sm">{plan.description}</p>}
                    <div className="rm-metric mb-1">{price === 0 ? 'Free' : formatINR(price)}</div>
                    <div className="rm-text-sm rm-text-muted mb-3">{price === 0 ? '' : `per ${cycle === 'yearly' ? 'year' : 'month'}, incl. GST`}</div>
                    <ul className="list-unstyled rm-text-sm flex-grow-1">
                      {limits.map(([label, value]) => (
                        <li key={label} className="d-flex gap-2 mb-1"><CheckCircle2 size={16} className="text-success flex-shrink-0" aria-hidden="true" /> {value ? `Up to ${value}` : 'Unlimited'} {label}</li>
                      ))}
                      <li className="d-flex gap-2 mb-1"><CheckCircle2 size={16} className={plan.features?.onlinePayments === false ? 'rm-text-muted' : 'text-success'} aria-hidden="true" /> Online payments {plan.features?.onlinePayments === false ? '(not included)' : ''}</li>
                      <li className="d-flex gap-2"><CheckCircle2 size={16} className={plan.features?.reports === false ? 'rm-text-muted' : 'text-success'} aria-hidden="true" /> Reports {plan.features?.reports === false ? '(not included)' : ''}</li>
                    </ul>
                    {isOwner && (
                      <LoadingButton className={`btn ${isCurrent ? 'btn-light' : 'btn-primary'} w-100`} loading={paying === plan._id} disabled={Boolean(paying)} onClick={() => choose(plan)}>
                        {isCurrent ? `Renew (${cycle})` : `Choose ${plan.name}`}
                      </LoadingButton>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="card rm-table-card">
        <div className="card-body">
          <h2 className="rm-card-title p-3 mb-0">Payment history</h2>
          {payments.length ? (
            <div className="table-responsive">
              <table className="table rm-table">
                <thead><tr><th>Date</th><th>Plan</th><th>Period</th><th>Method</th><th>Amount</th></tr></thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p._id}>
                      <td className="rm-text-sm">{formatDateTime(p.capturedAt || p.createdAt)}</td>
                      <td>{p.planName} · {p.billingCycle}</td>
                      <td className="rm-text-sm">{fmtDate(p.periodStart)} – {fmtDate(p.periodEnd)}</td>
                      <td>{p.method === 'razorpay' ? 'Online' : 'Manual'}{p.reference ? ` · ${p.reference}` : ''}</td>
                      <td className="fw-semibold">{formatINR(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="rm-text-muted px-3 pb-3 mb-0">No payments yet.</p>}
        </div>
      </div>
    </>
  );
}
