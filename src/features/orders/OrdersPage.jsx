import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ClipboardList, Eye, MoreVertical, Printer, Receipt, XCircle } from 'lucide-react';
import { BILLING_ROLES } from '../billing/billingUi';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import LoadingButton from '../../components/common/LoadingButton';
import ConnectionBadge from '../../realtime/ConnectionBadge';
import OrderDetailsDrawer from './OrderDetailsDrawer';
import CancelOrderDialog from './CancelOrderDialog';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { useSocketEvent } from '../../realtime/RealtimeProvider';
import { orderApi } from '../../api/order.api';
import { tableApi } from '../../api/table.api';
import { formatINR } from '../../utils/money';
import { formatDateTime, timeAgo, toDateInput } from '../../utils/time';
import { getErrorMessage } from '../../utils/apiError';
import { ROLES } from '../../utils/roles';
import { ORDER_STATUS_META, PAYMENT_STATUS_META, canCancel, itemCount, nextAction } from './orderUi';
import { printKot } from './printKot';

const TABS = [
  { id: '', label: 'All Orders', countKey: 'all' },
  { id: 'new', label: 'New' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
  { id: 'served', label: 'Served' },
  { id: 'cancelled', label: 'Cancelled' },
];

function dateRange(preset, custom) {
  const today = new Date();
  if (preset === 'today') return { from: toDateInput(today), to: toDateInput(today) };
  if (preset === 'yesterday') {
    const d = new Date(today);
    d.setDate(d.getDate() - 1);
    return { from: toDateInput(d), to: toDateInput(d) };
  }
  if (preset === '7d') {
    const d = new Date(today);
    d.setDate(d.getDate() - 6);
    return { from: toDateInput(d), to: toDateInput(today) };
  }
  if (preset === 'custom') return { from: custom.from || undefined, to: custom.to || undefined };
  return {};
}

export default function OrdersPage() {
  const { user, restaurant } = useAuth();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('order');

  const [tab, setTab] = useState('');
  const [search, setSearch] = useState('');
  const [preset, setPreset] = useState('today');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [tableId, setTableId] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [cancelOrder, setCancelOrder] = useState(null);
  const debouncedSearch = useDebouncedValue(search.trim(), 350);

  const range = dateRange(preset, custom);
  const query = useMemo(
    () => ({
      page,
      limit: 25,
      status: tab || undefined,
      search: debouncedSearch || undefined,
      tableId: tableId || undefined,
      paymentStatus: paymentStatus || undefined,
      ...range,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [page, tab, debouncedSearch, tableId, paymentStatus, preset, custom.from, custom.to],
  );

  const { data, setData, loading, error, reload } = useFetch(() => orderApi.list(query), [JSON.stringify(query)]);
  const canSeeTables = [ROLES.OWNER, ROLES.MANAGER, ROLES.WAITER].includes(user.role);
  const tablesState = useFetch(() => (canSeeTables ? tableApi.list() : Promise.resolve([])), []);

  useEffect(() => setPage(1), [tab, debouncedSearch, tableId, paymentStatus, preset, custom.from, custom.to]);

  // Live updates: coalesce bursts of events into one refresh.
  const refreshTimer = useRef(null);
  const scheduleRefresh = useCallback(() => {
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => reload(), 400);
  }, [reload]);
  useEffect(() => () => clearTimeout(refreshTimer.current), []);
  useSocketEvent('order:created', scheduleRefresh);
  useSocketEvent('order:updated', scheduleRefresh);
  useSocketEvent('connect', scheduleRefresh);

  const openOrder = (id) => setParams((p) => { p.set('order', id); return p; });
  const closeOrder = useCallback(() => setParams((p) => { p.delete('order'); return p; }), [setParams]);

  const replaceOrder = (order) =>
    setData((d) => (d ? { ...d, orders: d.orders.map((o) => (o._id === order._id ? order : o)) } : d));

  const advance = async (order) => {
    const next = nextAction(order.status, user.role);
    setBusyId(order._id);
    try {
      replaceOrder(await orderApi.setStatus(order._id, next.status));
      toast.success(`Order #${order.orderNumber}: ${ORDER_STATUS_META[next.status].label}`);
      scheduleRefresh();
    } catch (err) {
      toast.error(getErrorMessage(err));
      reload();
    } finally {
      setBusyId(null);
    }
  };

  const counts = data?.meta?.statusCounts || {};
  const hasFilters = Boolean(debouncedSearch || tableId || paymentStatus || tab);

  let body;
  if (loading && !data) body = <div className="p-3"><LoadingSkeleton rows={6} height={52} /></div>;
  else if (error) body = <ErrorState error={error} onRetry={reload} />;
  else if (!data.orders.length) {
    body = (
      <EmptyState
        icon={ClipboardList}
        title={hasFilters ? 'No orders match your filters' : 'No orders yet'}
        description={hasFilters ? 'Try a different filter or date range.' : 'New orders from table QR codes will appear here instantly.'}
      />
    );
  } else {
    body = (
      <>
        <div className="table-responsive">
          <table className="table rm-table">
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Customer</th>
                <th scope="col">Table</th>
                <th scope="col">Items</th>
                <th scope="col">Amount</th>
                <th scope="col">Payment</th>
                <th scope="col">Status</th>
                <th scope="col">Time</th>
                <th scope="col" className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.orders.map((order) => {
                const status = ORDER_STATUS_META[order.status];
                const payment = PAYMENT_STATUS_META[order.paymentStatus];
                const next = nextAction(order.status, user.role);
                const cancellable = canCancel(order.status, user.role);
                return (
                  <tr key={order._id} className={order.status === 'new' ? 'rm-row-new' : ''}>
                    <td>
                      <button type="button" className="rm-link-btn fw-semibold fs-6" onClick={() => openOrder(order._id)}>
                        #{order.orderNumber}
                      </button>
                    </td>
                    <td>
                      <div className="text-nowrap">{order.customer.name}</div>
                      <div className="rm-text-sm rm-text-muted">{order.customer.mobile}</div>
                    </td>
                    <td className="fw-semibold">{order.tableNumber}</td>
                    <td className="rm-text-sm" style={{ maxWidth: 220 }}>
                      <div className="text-truncate">{order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</div>
                      <div className="rm-text-muted">{itemCount(order)} items</div>
                    </td>
                    <td className="text-nowrap fw-semibold">{formatINR(order.pricing.grandTotal)}</td>
                    <td><StatusBadge status={order.paymentStatus} label={payment.label} tone={payment.tone} /></td>
                    <td><StatusBadge status={order.status} label={status.label} tone={status.tone} /></td>
                    <td className="text-nowrap rm-text-sm" title={formatDateTime(order.createdAt)}>{timeAgo(order.createdAt)}</td>
                    <td>
                      <div className="d-flex justify-content-end align-items-center gap-2">
                        {next && (
                          <LoadingButton className="btn btn-primary btn-sm text-nowrap" loading={busyId === order._id} onClick={() => advance(order)}>
                            {next.label}
                          </LoadingButton>
                        )}
                        <button type="button" className="btn btn-light btn-icon" onClick={() => openOrder(order._id)} aria-label={`View order ${order.orderNumber}`}>
                          <Eye size={16} />
                        </button>
                        <div className="dropdown">
                          <button type="button" className="btn btn-light btn-icon" data-bs-toggle="dropdown" aria-expanded="false" aria-label={`More actions for order ${order.orderNumber}`}>
                            <MoreVertical size={16} />
                          </button>
                          <ul className="dropdown-menu dropdown-menu-end">
                            <li>
                              <button type="button" className="dropdown-item" onClick={() => printKot(order, restaurant?.name || '')}>
                                <Printer size={15} aria-hidden="true" /> Print KOT
                              </button>
                            </li>
                            {BILLING_ROLES.includes(user.role) && order.status !== 'cancelled' && (
                              <li>
                                <Link className="dropdown-item" to={`/admin/billing/sessions/${order.tableSessionId}`}>
                                  <Receipt size={15} aria-hidden="true" /> {order.invoiceId ? 'View bill' : 'Generate Bill'}
                                </Link>
                              </li>
                            )}
                            {cancellable && (
                              <li>
                                <button type="button" className="dropdown-item text-danger" onClick={() => setCancelOrder(order)}>
                                  <XCircle size={15} aria-hidden="true" /> {order.status === 'new' ? 'Reject' : 'Cancel'}
                                </button>
                              </li>
                            )}
                          </ul>
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-3 pb-3"><Pagination meta={data.meta} onChange={setPage} /></div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Orders" subtitle="Track and update orders as they come in." actions={<ConnectionBadge />} />

      <div className="rm-tabs" role="tablist" aria-label="Order status">
        {TABS.map((t) => (
          <button
            key={t.id || 'all'}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`rm-tab${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
            <span className="rm-tab-count">{counts[t.countKey || t.id] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="rm-toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Order #, customer name or mobile" label="Search orders" />
        <select className="form-select" value={preset} onChange={(e) => setPreset(e.target.value)} aria-label="Date range">
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="7d">Last 7 days</option>
          <option value="custom">Custom range</option>
          <option value="all">All time</option>
        </select>
        {preset === 'custom' && (
          <>
            <input type="date" className="form-control" style={{ width: 'auto' }} value={custom.from} max={custom.to || undefined} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} aria-label="From date" />
            <input type="date" className="form-control" style={{ width: 'auto' }} value={custom.to} min={custom.from || undefined} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} aria-label="To date" />
          </>
        )}
        {canSeeTables && (
          <select className="form-select" value={tableId} onChange={(e) => setTableId(e.target.value)} aria-label="Filter by table">
            <option value="">All tables</option>
            {(tablesState.data || []).map((t) => <option key={t._id} value={t._id}>Table {t.number}</option>)}
          </select>
        )}
        <select className="form-select" value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} aria-label="Filter by payment status">
          <option value="">Any payment</option>
          {Object.entries(PAYMENT_STATUS_META).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
        </select>
      </div>

      <div className="card rm-table-card"><div className="card-body">{body}</div></div>

      <OrderDetailsDrawer
        orderId={selectedId}
        onClose={closeOrder}
        onCancel={setCancelOrder}
        onChanged={(order) => { replaceOrder(order); scheduleRefresh(); }}
      />
      <CancelOrderDialog
        order={cancelOrder}
        onClose={() => setCancelOrder(null)}
        onCancelled={(order) => { replaceOrder(order); setCancelOrder(null); scheduleRefresh(); }}
      />
    </>
  );
}
