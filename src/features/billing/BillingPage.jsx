import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banknote, CreditCard, FileDown, FileText, Hourglass, Receipt, Wallet } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import Pagination from '../../components/common/Pagination';
import SearchInput from '../../components/common/SearchInput';
import LoadingButton from '../../components/common/LoadingButton';
import DiscountsTab from './DiscountsTab';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { useRealtime } from '../../realtime/RealtimeProvider';
import { billingApi } from '../../api/billing.api';
import { downloadFile } from '../../utils/download';
import { formatINR } from '../../utils/money';
import { formatDateTime, timeAgo, toDateInput } from '../../utils/time';
import { getErrorMessage } from '../../utils/apiError';
import { BILLING_ADMIN_ROLES, METHOD_LABELS, paymentBadge } from './billingUi';
import BillRequestBadge from '../../components/common/BillRequestBadge';

function rangeFor(preset) {
  const today = new Date();
  if (preset === 'today') return { from: toDateInput(today), to: toDateInput(today) };
  if (preset === '7d') {
    const d = new Date(today);
    d.setDate(d.getDate() - 6);
    return { from: toDateInput(d), to: toDateInput(today) };
  }
  if (preset === 'month') return { from: toDateInput(new Date(today.getFullYear(), today.getMonth(), 1)), to: toDateInput(today) };
  return {};
}

/** Re-fetches (debounced) whenever any of the given socket events arrives. */
function useLiveReload(reload, events) {
  const { socket } = useRealtime();
  const timer = useRef(null);
  const refresh = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => reload(), 400);
  }, [reload]);
  const eventKey = events.join(',');

  useEffect(() => {
    if (!socket) return undefined;
    const names = eventKey.split(',');
    names.forEach((name) => socket.on(name, refresh));
    return () => names.forEach((name) => socket.off(name, refresh));
  }, [socket, eventKey, refresh]);
  useEffect(() => () => clearTimeout(timer.current), []);
}

function OpenBillsTab() {
  const { data, loading, error, reload } = useFetch(() => billingApi.open(), []);
  useLiveReload(reload, ['bill:updated', 'order:created', 'order:updated', 'table:updated', 'connect']);

  if (loading && !data) return <div className="p-3"><LoadingSkeleton rows={4} /></div>;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data.length) {
    return <EmptyState icon={Receipt} title="No open tables" description="Bills appear here while guests are seated." />;
  }
  return (
    <div className="table-responsive">
      <table className="table rm-table">
        <thead>
          <tr><th>Table</th><th>Seated</th><th>Orders</th><th>Bill total</th><th>Paid</th><th>Balance</th><th className="text-end">Action</th></tr>
        </thead>
        <tbody>
          {data.map((b) => (
            <tr key={b.sessionId}>
              <td className="rm-cell-title">
                {b.tableNumber}
                {b.billRequest && <div className="mt-1"><BillRequestBadge request={b.billRequest} /></div>}
              </td>
              <td className="rm-text-sm">{timeAgo(b.startedAt)} · {b.guestCount} guest{b.guestCount === 1 ? '' : 's'}</td>
              <td>{b.orderCount}</td>
              <td>{formatINR(b.grandTotal)}{b.hasDiscount && <span className="rm-badge rm-badge-primary ms-2">Discount</span>}</td>
              <td>{formatINR(b.paid)}</td>
              <td>
                {b.orderCount === 0 ? <span className="rm-text-muted">—</span> : b.balance > 0 ? (
                  <span className="fw-semibold text-danger">{formatINR(b.balance)}</span>
                ) : (
                  <StatusBadge status="paid" label="Paid" tone="success" />
                )}
              </td>
              <td className="text-end">
                <Link to={`/admin/billing/sessions/${b.sessionId}`} className={`btn btn-sm ${b.balance > 0 ? 'btn-primary' : 'btn-light'}`}>
                  {b.balance > 0 ? 'Take payment' : 'Open bill'}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TransactionsTab({ range }) {
  const [method, setMethod] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [method, range.from, range.to]);
  const { data, loading, error, reload } = useFetch(
    () => billingApi.payments({ ...range, method: method || undefined, page, limit: 25 }),
    [range.from, range.to, method, page],
  );
  useLiveReload(reload, ['bill:updated', 'connect']);

  return (
    <>
      <div className="rm-toolbar px-3 pt-3 mb-0">
        <select className="form-select" value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Filter by method">
          <option value="">All methods</option>
          {Object.entries(METHOD_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      {loading && !data ? <div className="p-3"><LoadingSkeleton rows={5} /></div> : error ? <ErrorState error={error} onRetry={reload} /> : !data.payments.length ? (
        <EmptyState icon={Wallet} title="No payments in this period" description="Payments recorded at the counter or online appear here." />
      ) : (
        <>
          <div className="table-responsive">
            <table className="table rm-table">
              <thead>
                <tr><th>Transaction</th><th>Orders</th><th>Customer</th><th>Method</th><th>Amount</th><th>Status</th><th>Date</th></tr>
              </thead>
              <tbody>
                {data.payments.map((p) => {
                  const badge = paymentBadge(p);
                  return (
                    <tr key={p._id}>
                      <td className="rm-text-sm">
                        <Link to={`/admin/billing/sessions/${p.tableSessionId}`} className="fw-semibold">{(p.razorpayPaymentId || p._id).slice(-10).toUpperCase()}</Link>
                        <div className="rm-text-muted">Table {p.tableNumber}</div>
                      </td>
                      <td className="rm-text-sm">{p.orderNumbers.map((n) => `#${n}`).join(', ')}</td>
                      <td>{p.customerName || '—'}</td>
                      <td>{METHOD_LABELS[p.method]}{p.reference && <div className="rm-text-sm rm-text-muted">Ref {p.reference}</div>}</td>
                      <td className="fw-semibold text-nowrap">
                        {formatINR(p.amount)}
                        {p.refundedAmount > 0 && <div className="rm-text-sm rm-text-muted">−{formatINR(p.refundedAmount)} refunded</div>}
                      </td>
                      <td><StatusBadge status={p.status} label={badge.label} tone={badge.tone} /></td>
                      <td className="rm-text-sm text-nowrap">{formatDateTime(p.capturedAt || p.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-3 pb-3"><Pagination meta={data.meta} onChange={setPage} /></div>
        </>
      )}
    </>
  );
}

function InvoicesTab({ range }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [downloading, setDownloading] = useState(null);
  const debounced = useDebouncedValue(search.trim(), 350);
  useEffect(() => setPage(1), [debounced, range.from, range.to]);
  const { data, loading, error, reload } = useFetch(
    () => billingApi.invoices({ ...range, search: debounced || undefined, page, limit: 25 }),
    [range.from, range.to, debounced, page],
  );

  const download = async (inv) => {
    setDownloading(inv._id);
    try {
      await downloadFile(billingApi.invoicePdfUrl(inv._id), `${inv.invoiceNumber}.pdf`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading(null);
    }
  };

  return (
    <>
      <div className="rm-toolbar px-3 pt-3 mb-0">
        <SearchInput value={search} onChange={setSearch} placeholder="Invoice number" label="Search invoices" />
      </div>
      {loading && !data ? <div className="p-3"><LoadingSkeleton rows={5} /></div> : error ? <ErrorState error={error} onRetry={reload} /> : !data.invoices.length ? (
        <EmptyState icon={FileText} title="No invoices in this period" description="An invoice is issued automatically when a bill is fully paid." />
      ) : (
        <>
          <div className="table-responsive">
            <table className="table rm-table">
              <thead><tr><th>Invoice</th><th>Date</th><th>Table</th><th>Customer</th><th>Amount</th><th className="text-end">PDF</th></tr></thead>
              <tbody>
                {data.invoices.map((inv) => (
                  <tr key={inv._id}>
                    <td className="rm-cell-title"><Link to={`/admin/billing/sessions/${inv.tableSessionId}`}>{inv.invoiceNumber}</Link></td>
                    <td className="rm-text-sm text-nowrap">{formatDateTime(inv.issuedAt)}</td>
                    <td>{inv.tableNumber}</td>
                    <td>{inv.customer?.name}</td>
                    <td className="fw-semibold">{formatINR(inv.pricing.grandTotal)}</td>
                    <td className="text-end">
                      <LoadingButton className="btn btn-light btn-sm" loading={downloading === inv._id} onClick={() => download(inv)}>
                        <FileDown size={15} aria-hidden="true" /> Download
                      </LoadingButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-3 pb-3"><Pagination meta={data.meta} onChange={setPage} /></div>
        </>
      )}
    </>
  );
}

export default function BillingPage() {
  const { user } = useAuth();
  const isAdmin = BILLING_ADMIN_ROLES.includes(user.role);
  const [params, setParams] = useSearchParams();
  const tabs = [
    { id: 'open', label: 'Open bills' },
    { id: 'transactions', label: 'Transactions' },
    { id: 'invoices', label: 'Invoices' },
    ...(isAdmin ? [{ id: 'discounts', label: 'Discounts' }] : []),
  ];
  const tab = tabs.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'open';
  const [preset, setPreset] = useState('today');
  const range = rangeFor(preset);

  const summary = useFetch(() => billingApi.summary(range), [preset]);
  useLiveReload(summary.reload, ['bill:updated', 'connect']);
  const s = summary.data;

  return (
    <>
      <PageHeader
        title="Billing & Payments"
        subtitle="Take payments, apply discounts and download invoices."
        actions={
          <select className="form-select" value={preset} onChange={(e) => setPreset(e.target.value)} aria-label="Period" style={{ minWidth: 160 }}>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="month">This month</option>
            <option value="all">All time</option>
          </select>
        }
      />

      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3"><StatCard label="Total Collections" value={s && formatINR(s.totalCollections)} icon={Wallet} loading={!s} hint="Net of refunds" /></div>
        <div className="col-6 col-xl-3"><StatCard label="Online Payments" value={s && formatINR(s.online)} icon={CreditCard} loading={!s} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Cash Collections" value={s && formatINR(s.cash)} icon={Banknote} loading={!s} hint={s && s.upi ? `UPI at counter: ${formatINR(s.upi)}` : null} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Outstanding Amount" value={s && formatINR(s.outstanding)} icon={Hourglass} loading={!s} hint={s && `${s.openBills} unpaid table${s.openBills === 1 ? '' : 's'} now`} /></div>
      </div>

      <div className="rm-tabs" role="tablist" aria-label="Billing sections">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`rm-tab${tab === t.id ? ' active' : ''}`} onClick={() => setParams({ tab: t.id }, { replace: true })}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'discounts' ? (
        <DiscountsTab />
      ) : (
        <div className="card rm-table-card">
          <div className="card-body">
            {tab === 'open' && <OpenBillsTab />}
            {tab === 'transactions' && <TransactionsTab range={range} />}
            {tab === 'invoices' && <InvoicesTab range={range} />}
          </div>
        </div>
      )}
    </>
  );
}
