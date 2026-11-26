import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import FormInput from '../../components/common/FormInput';
import SwitchInput from '../../components/common/SwitchInput';
import LoadingButton from '../../components/common/LoadingButton';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import { SUBSCRIPTION_META, platformApi } from '../../api/platform.api';
import { formatINR, rupeesToPaise } from '../../utils/money';
import { formatDateTime } from '../../utils/time';
import { getErrorMessage, getFieldErrors } from '../../utils/apiError';
import { ROLES, ROLE_LABELS } from '../../utils/roles';

const dateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

function StatusDialog({ restaurant, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  if (!restaurant) return null;
  const suspend = restaurant.status === 'active';
  const submit = async () => {
    if (reason.trim().length < 5) { setError('Give a reason (at least 5 characters)'); return; }
    setSaving(true);
    try {
      const res = await platformApi.setRestaurantStatus(restaurant._id, { status: suspend ? 'suspended' : 'active', reason: reason.trim() });
      toast.success(res.message);
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal show onClose={onClose} preventClose={saving} title={suspend ? `Suspend ${restaurant.name}?` : `Reactivate ${restaurant.name}?`}
      footer={<><button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Cancel</button>
        <LoadingButton className={`btn ${suspend ? 'btn-danger' : 'btn-primary'}`} loading={saving} onClick={submit}>{suspend ? 'Suspend' : 'Reactivate'}</LoadingButton></>}>
      <p className="rm-text-muted">{suspend ? 'All staff are signed out immediately and customers cannot order until the restaurant is reactivated.' : 'Staff can sign in and customers can order again.'}</p>
      <FormInput as="textarea" label="Reason (audit log)" name="reason" value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} error={error} rows={2} maxLength={200} className="mb-0" required />
    </Modal>
  );
}

function SubscriptionDialog({ restaurantId, subscription, plans, onClose, onDone }) {
  const [values, setValues] = useState({ planId: subscription.planId || '', trialEndsAt: dateInput(subscription.trialEndsAt), currentPeriodEnd: dateInput(subscription.currentPeriodEnd), cancel: subscription.status === 'cancelled', notes: subscription.notes || '' });
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    setSaving(true);
    try {
      await platformApi.updateSubscription(restaurantId, {
        ...(values.planId && values.planId !== String(subscription.planId || '') && { planId: values.planId }),
        trialEndsAt: values.trialEndsAt || null,
        currentPeriodEnd: values.currentPeriodEnd || null,
        cancel: values.cancel,
        notes: values.notes,
      });
      toast.success('Subscription updated');
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal show onClose={onClose} preventClose={saving} title="Adjust subscription" subtitle="Status is recalculated from the dates (unless cancelled). Changes are audit-logged."
      footer={<><button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Cancel</button><LoadingButton loading={saving} onClick={submit}>Save</LoadingButton></>}>
      <FormInput as="select" label="Plan" name="planId" value={values.planId} onChange={(e) => setValues((v) => ({ ...v, planId: e.target.value }))}>
        <option value="">{subscription.planId ? 'Keep current plan' : 'Trial (no plan)'}</option>
        {plans.filter((p) => p.isActive).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
      </FormInput>
      <div className="row g-3 mb-3">
        <div className="col-6"><FormInput type="date" label="Trial ends" name="trialEndsAt" value={values.trialEndsAt} onChange={(e) => setValues((v) => ({ ...v, trialEndsAt: e.target.value }))} className="" /></div>
        <div className="col-6"><FormInput type="date" label="Paid period ends" name="currentPeriodEnd" value={values.currentPeriodEnd} onChange={(e) => setValues((v) => ({ ...v, currentPeriodEnd: e.target.value }))} className="" /></div>
      </div>
      <SwitchInput label="Cancelled" description="Stops customer ordering regardless of dates." checked={values.cancel} onChange={(cancel) => setValues((v) => ({ ...v, cancel }))} />
      <FormInput as="textarea" label="Notes" name="notes" value={values.notes} onChange={(e) => setValues((v) => ({ ...v, notes: e.target.value }))} rows={2} maxLength={300} className="mb-0" />
    </Modal>
  );
}

function ManualPaymentDialog({ restaurantId, plans, onClose, onDone }) {
  const active = plans.filter((p) => p.isActive);
  const [values, setValues] = useState({ planId: active[0]?._id || '', billingCycle: 'monthly', amount: '', reference: '', note: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const plan = active.find((p) => p._id === values.planId);
  const defaultAmount = plan ? (values.billingCycle === 'yearly' ? plan.priceYearly : plan.priceMonthly) : 0;
  const submit = async () => {
    const amount = values.amount ? rupeesToPaise(values.amount) : defaultAmount;
    if (amount === null) { setErrors({ amount: 'Enter a valid amount' }); return; }
    setSaving(true);
    try {
      await platformApi.recordPayment(restaurantId, { planId: values.planId, billingCycle: values.billingCycle, amount, reference: values.reference.trim(), note: values.note.trim() });
      toast.success('Payment recorded and subscription extended');
      onDone();
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal show onClose={onClose} preventClose={saving} title="Record manual payment" subtitle="For bank transfers or cheques. Extends the subscription immediately."
      footer={<><button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>Cancel</button><LoadingButton loading={saving} onClick={submit} disabled={!values.planId}>Record payment</LoadingButton></>}>
      <div className="row g-3 mb-3">
        <div className="col-7"><FormInput as="select" label="Plan" name="planId" value={values.planId} onChange={(e) => setValues((v) => ({ ...v, planId: e.target.value }))} className="">{active.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</FormInput></div>
        <div className="col-5"><FormInput as="select" label="Cycle" name="billingCycle" value={values.billingCycle} onChange={(e) => setValues((v) => ({ ...v, billingCycle: e.target.value }))} className=""><option value="monthly">Monthly</option><option value="yearly">Yearly</option></FormInput></div>
      </div>
      <FormInput label="Amount received" name="amount" prefix="₹" inputMode="decimal" placeholder={String(defaultAmount / 100)} value={values.amount} onChange={(e) => setValues((v) => ({ ...v, amount: e.target.value }))} error={errors.amount} hint={`Leave empty for the plan price (${formatINR(defaultAmount)}).`} />
      <FormInput label="Reference (UTR / cheque no.)" name="reference" value={values.reference} onChange={(e) => setValues((v) => ({ ...v, reference: e.target.value }))} maxLength={80} />
      <FormInput label="Note" name="note" value={values.note} onChange={(e) => setValues((v) => ({ ...v, note: e.target.value }))} maxLength={200} className="mb-0" />
    </Modal>
  );
}

const SUPPORT_VIEWS = [
  { id: 'orders', label: 'Recent orders' },
  { id: 'staff', label: 'Staff accounts' },
  { id: 'audit', label: 'Audit log' },
  { id: 'menu', label: 'Menu summary' },
];

/** Read-only support access. Every view requires a reason and is logged in the restaurant's audit log. */
function SupportPanel({ restaurantId }) {
  const [view, setView] = useState('orders');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setResult(null), [view]);

  const open = async () => {
    if (reason.trim().length < 5) { setError('Enter the ticket or reason (at least 5 characters)'); return; }
    setBusy(true);
    try {
      setResult(await platformApi.supportView(restaurantId, view, reason.trim()));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  let content = null;
  if (result?.view === 'orders') {
    content = (
      <table className="table rm-table"><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Status</th><th>Amount</th></tr></thead>
        <tbody>{result.items.map((o) => <tr key={o._id}><td>#{o.orderNumber}</td><td className="rm-text-sm">{formatDateTime(o.createdAt)}</td><td>{o.customer?.name} <span className="rm-text-muted">{o.customer?.mobile}</span></td><td className="text-capitalize">{o.status}</td><td>{formatINR(o.pricing.grandTotal)}</td></tr>)}</tbody></table>
    );
  } else if (result?.view === 'staff') {
    content = (
      <table className="table rm-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last sign-in</th></tr></thead>
        <tbody>{result.items.map((s) => <tr key={s._id}><td>{s.name}</td><td className="text-break">{s.email}</td><td>{ROLE_LABELS[s.role]}</td><td>{s.status}{s.invitePending ? ' (invited)' : ''}</td><td className="rm-text-sm">{s.lastLoginAt ? formatDateTime(s.lastLoginAt) : 'Never'}</td></tr>)}</tbody></table>
    );
  } else if (result?.view === 'audit') {
    content = (
      <table className="table rm-table"><thead><tr><th>When</th><th>Action</th><th>Role</th><th>IP</th></tr></thead>
        <tbody>{result.items.map((a) => <tr key={a._id}><td className="rm-text-sm text-nowrap">{formatDateTime(a.createdAt)}</td><td><code>{a.action}</code></td><td>{a.actorRole || '—'}</td><td className="rm-text-sm">{a.ip}</td></tr>)}</tbody></table>
    );
  } else if (result?.view === 'menu') {
    content = <p className="px-3">{result.items.tables} tables · {result.items.products.length} products ({result.items.products.filter((p) => !p.isAvailable).length} unavailable)</p>;
  }

  return (
    <div className="card rm-table-card mt-4">
      <div className="card-body">
        <div className="p-3">
          <h2 className="rm-card-title d-flex align-items-center gap-2 mb-1"><ShieldAlert size={18} aria-hidden="true" /> Support access</h2>
          <p className="rm-text-muted rm-text-sm">Read-only. Each view is recorded in this restaurant&apos;s audit log with your reason. Customer phone numbers are masked.</p>
          <div className="row g-2 align-items-start">
            <div className="col-12 col-md-3"><select className="form-select" value={view} onChange={(e) => setView(e.target.value)} aria-label="Support view">{SUPPORT_VIEWS.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></div>
            <div className="col-12 col-md-6"><FormInput name="reason" placeholder="Ticket number / reason" value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} error={error} className="" aria-label="Reason for access" /></div>
            <div className="col-12 col-md-3"><LoadingButton className="btn btn-light w-100" loading={busy} onClick={open}><Eye size={16} aria-hidden="true" /> Open view</LoadingButton></div>
          </div>
        </div>
        {content && <div className="table-responsive">{content}</div>}
      </div>
    </div>
  );
}

export default function RestaurantDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isSuper = user.role === ROLES.SUPER_ADMIN;
  const { data, loading, error, reload } = useFetch(() => platformApi.restaurant(id), [id]);
  const plansState = useFetch(() => platformApi.plans(), []);
  const [dialog, setDialog] = useState(null);

  if (loading && !data) return <LoadingSkeleton rows={6} height={60} />;
  if (error) return <div className="card"><div className="card-body"><ErrorState error={error} onRetry={reload} /></div></div>;

  const { restaurant, owner, subscription: sub, usage, payments, activity } = data;
  const subMeta = SUBSCRIPTION_META[sub.status];
  const plans = plansState.data || [];
  const done = () => { setDialog(null); reload(); };

  return (
    <>
      <Link to="/platform/restaurants" className="d-inline-flex align-items-center gap-1 rm-text-muted mb-2"><ArrowLeft size={15} aria-hidden="true" /> Restaurants</Link>
      <PageHeader
        title={restaurant.name}
        subtitle={`Registered ${formatDateTime(restaurant.createdAt)}`}
        actions={isSuper && (
          <button type="button" className={`btn ${restaurant.status === 'active' ? 'btn-light text-danger' : 'btn-primary'}`} onClick={() => setDialog('status')}>
            {restaurant.status === 'active' ? 'Suspend' : 'Reactivate'}
          </button>
        )}
      />
      {restaurant.status !== 'active' && <div className="alert alert-danger">This restaurant is suspended: staff cannot sign in and customers cannot order.</div>}

      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3"><StatCard label="Orders (30 days)" value={activity.ordersLast30Days} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Tables" value={usage.tables} hint={sub.plan?.limits?.maxTables ? `Limit ${sub.plan.limits.maxTables}` : 'Unlimited'} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Products" value={usage.products} hint={sub.plan?.limits?.maxProducts ? `Limit ${sub.plan.limits.maxProducts}` : 'Unlimited'} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Staff" value={usage.staff} hint={sub.plan?.limits?.maxStaff ? `Limit ${sub.plan.limits.maxStaff}` : 'Unlimited'} /></div>
      </div>

      <div className="row g-4">
        <div className="col-12 col-xl-5">
          <div className="card h-100">
            <div className="card-body">
              <h2 className="rm-card-title mb-3">Profile</h2>
              <dl className="rm-detail-grid">
                <div><dt>Owner</dt><dd>{owner?.name || '—'}</dd></div>
                <div><dt>Owner email</dt><dd>{owner?.email || '—'}</dd></div>
                <div><dt>Phone</dt><dd>{owner?.mobile || restaurant.phone || '—'}</dd></div>
                <div><dt>Owner last sign-in</dt><dd>{owner?.lastLoginAt ? formatDateTime(owner.lastLoginAt) : 'Never'}</dd></div>
                <div><dt>Legal name</dt><dd>{restaurant.legalName || '—'}</dd></div>
                <div><dt>GSTIN</dt><dd>{restaurant.gstin || '—'}</dd></div>
                <div><dt>City</dt><dd>{restaurant.address?.city || '—'}</dd></div>
                <div><dt>Slug</dt><dd>{restaurant.slug}</dd></div>
              </dl>
            </div>
          </div>
        </div>
        <div className="col-12 col-xl-7">
          <div className="card h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-start mb-3">
                <h2 className="rm-card-title mb-0">Subscription</h2>
                <StatusBadge status={sub.status} label={subMeta.label} tone={subMeta.tone} />
              </div>
              <dl className="rm-detail-grid mb-3">
                <div><dt>Plan</dt><dd>{sub.plan?.name || 'Free trial'} {sub.planId ? `· ${sub.billingCycle}` : ''}</dd></div>
                <div><dt>Trial ends</dt><dd>{fmtDate(sub.trialEndsAt)}</dd></div>
                <div><dt>Paid period ends</dt><dd>{fmtDate(sub.currentPeriodEnd)}</dd></div>
                <div><dt>Notes</dt><dd>{sub.notes || '—'}</dd></div>
              </dl>
              {isSuper && (
                <div className="d-flex flex-wrap gap-2">
                  <button type="button" className="btn btn-light btn-sm" onClick={() => setDialog('subscription')}>Adjust subscription</button>
                  <button type="button" className="btn btn-light btn-sm" onClick={() => setDialog('payment')} disabled={!plans.some((p) => p.isActive)}>Record manual payment</button>
                </div>
              )}
              <h3 className="rm-card-title mt-4 mb-2">Payments</h3>
              {payments.length ? (
                <ul className="list-unstyled mb-0">
                  {payments.map((p) => (
                    <li key={p._id} className="d-flex justify-content-between py-1 border-bottom rm-text-sm">
                      <span>{formatDateTime(p.capturedAt || p.createdAt)} · {p.planName} ({p.billingCycle}) · {p.method}{p.reference ? ` · ${p.reference}` : ''}</span>
                      <span className="fw-semibold">{p.status === 'captured' ? formatINR(p.amount) : p.status}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="rm-text-muted mb-0">No payments yet.</p>}
            </div>
          </div>
        </div>
      </div>

      <SupportPanel restaurantId={restaurant._id} />

      {dialog === 'status' && <StatusDialog restaurant={restaurant} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === 'subscription' && <SubscriptionDialog restaurantId={restaurant._id} subscription={sub} plans={plans} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === 'payment' && <ManualPaymentDialog restaurantId={restaurant._id} plans={plans} onClose={() => setDialog(null)} onDone={done} />}
    </>
  );
}
