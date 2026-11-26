import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Crown, ShieldCheck } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import useFetch from '../../hooks/useFetch';
import { SUBSCRIPTION_META, platformApi } from '../../api/platform.api';
import { formatINR } from '../../utils/money';
import { formatDateTime } from '../../utils/time';

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

/** Shared list scaffold: filters → table → pagination. */
function useList(fetcher, deps) {
  const [page, setPage] = useState(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setPage(1), deps);
  const state = useFetch(() => fetcher(page), [...deps, page]);
  return { ...state, page, setPage };
}

function ListBody({ state, empty, children }) {
  if (state.loading && !state.data) return <div className="p-3"><LoadingSkeleton rows={5} /></div>;
  if (state.error) return <ErrorState error={state.error} onRetry={state.reload} />;
  if (!state.data.meta.total) return empty;
  return (
    <>
      <div className="table-responsive">{children}</div>
      <div className="px-3 pb-3"><Pagination meta={state.data.meta} onChange={state.setPage} /></div>
    </>
  );
}

export function SubscriptionsPage() {
  const [status, setStatus] = useState('');
  const state = useList((page) => platformApi.subscriptions({ status: status || undefined, page, limit: 25 }), [status]);
  return (
    <>
      <PageHeader title="Subscriptions" subtitle="Plan and renewal status of every restaurant." />
      <div className="rm-toolbar">
        <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Subscription status">
          <option value="">All statuses</option>
          {Object.entries(SUBSCRIPTION_META).map(([v, m]) => <option key={v} value={v}>{m.label}</option>)}
        </select>
      </div>
      <div className="card rm-table-card"><div className="card-body">
        <ListBody state={state} empty={<EmptyState icon={Crown} title="No subscriptions" />}>
          <table className="table rm-table">
            <thead><tr><th>Restaurant</th><th>Plan</th><th>Status</th><th>Trial ends</th><th>Period ends</th><th>Monthly value</th></tr></thead>
            <tbody>
              {state.data?.subscriptions.map((s) => {
                const meta = SUBSCRIPTION_META[s.status];
                return (
                  <tr key={s._id}>
                    <td><Link to={`/platform/restaurants/${s.restaurantId}`} className="rm-cell-title">{s.restaurantName}</Link></td>
                    <td>{s.plan?.name}{s.planId ? <span className="rm-text-muted"> · {s.billingCycle}</span> : ''}</td>
                    <td><StatusBadge status={s.status} label={meta.label} tone={meta.tone} /></td>
                    <td className="rm-text-sm">{fmtDate(s.trialEndsAt)}</td>
                    <td className="rm-text-sm">{fmtDate(s.currentPeriodEnd)}</td>
                    <td>{['active', 'past_due'].includes(s.status) ? formatINR(s.monthlyValue) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ListBody>
      </div></div>
    </>
  );
}

export function PlatformPaymentsPage() {
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');
  const state = useList((page) => platformApi.payments({ method: method || undefined, status: status || undefined, page, limit: 25 }), [method, status]);
  return (
    <>
      <PageHeader title="Platform Payments" subtitle="Subscription payments received from restaurants." />
      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-6 col-xl-3"><StatCard label="Collected (all time)" value={state.data ? formatINR(state.data.meta.collectedTotal) : null} loading={!state.data} icon={CreditCard} /></div>
      </div>
      <div className="rm-toolbar">
        <select className="form-select" value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Method"><option value="">All methods</option><option value="razorpay">Online (Razorpay)</option><option value="manual">Manual</option></select>
        <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">Completed & failed</option><option value="captured">Completed</option><option value="failed">Failed</option><option value="created">Started (abandoned)</option></select>
      </div>
      <div className="card rm-table-card"><div className="card-body">
        <ListBody state={state} empty={<EmptyState icon={CreditCard} title="No payments yet" />}>
          <table className="table rm-table">
            <thead><tr><th>Date</th><th>Restaurant</th><th>Plan</th><th>Method</th><th>Period</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>
              {state.data?.payments.map((p) => (
                <tr key={p._id}>
                  <td className="rm-text-sm text-nowrap">{formatDateTime(p.capturedAt || p.createdAt)}</td>
                  <td><Link to={`/platform/restaurants/${p.restaurantId}`}>{p.restaurantName}</Link></td>
                  <td>{p.planName} · {p.billingCycle}</td>
                  <td>{p.method === 'razorpay' ? 'Online' : 'Manual'}{p.reference && <div className="rm-text-sm rm-text-muted">{p.reference}</div>}</td>
                  <td className="rm-text-sm">{p.periodStart ? `${fmtDate(p.periodStart)} – ${fmtDate(p.periodEnd)}` : '—'}</td>
                  <td className="fw-semibold">{formatINR(p.amount)}</td>
                  <td><StatusBadge status={p.status} label={{ captured: 'Paid', failed: 'Failed', created: 'Started' }[p.status]} tone={{ captured: 'success', failed: 'danger', created: 'neutral' }[p.status]} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </ListBody>
      </div></div>
    </>
  );
}

export function SupportPage() {
  const state = useList((page) => platformApi.supportLog({ page, limit: 25 }), []);
  return (
    <>
      <PageHeader title="Support" subtitle="Open a restaurant to use its read-only support views. Every access is listed here and in that restaurant's audit log." actions={<Link to="/platform/restaurants" className="btn btn-primary">Find a restaurant</Link>} />
      <div className="card rm-table-card"><div className="card-body">
        <h2 className="rm-card-title p-3 mb-0">Support access log</h2>
        <ListBody state={state} empty={<EmptyState icon={ShieldCheck} title="No support access yet" description="Accesses to restaurant data by platform admins will appear here." />}>
          <table className="table rm-table">
            <thead><tr><th>When</th><th>Admin</th><th>Restaurant</th><th>View</th><th>Reason</th></tr></thead>
            <tbody>
              {state.data?.logs.map((l) => (
                <tr key={l._id}>
                  <td className="rm-text-sm text-nowrap">{formatDateTime(l.createdAt)}</td>
                  <td>{l.actor?.name}<div className="rm-text-sm rm-text-muted">{l.actor?.email}</div></td>
                  <td><Link to={`/platform/restaurants/${l.restaurantId}`}>{l.restaurantName}</Link></td>
                  <td className="text-capitalize">{l.view}</td>
                  <td className="rm-text-sm">{l.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ListBody>
      </div></div>
    </>
  );
}
