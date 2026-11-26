import { useCallback, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Clock, IndianRupee, LayoutDashboard, Utensils } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import BarChart from '../../components/common/BarChart';
import StatusBadge from '../../components/common/StatusBadge';
import FoodTypeBadge from '../../components/common/FoodTypeBadge';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import { useRealtime } from '../../realtime/RealtimeProvider';
import { reportApi } from '../../api/people.api';
import { formatINR } from '../../utils/money';
import { timeAgo } from '../../utils/time';
import { ORDER_STATUS_META } from '../orders/orderUi';
import { METHOD_LABELS } from '../billing/billingUi';

/** "+20% vs yesterday" (only when yesterday had data). */
function comparison(today, yesterday) {
  if (!yesterday) return today ? 'No data yesterday' : null;
  const pct = Math.round(((today - yesterday) / yesterday) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}% vs yesterday`;
}

const dayLabel = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' });

export default function DashboardPage() {
  const { user } = useAuth();
  const { socket } = useRealtime();
  const { data, loading, error, reload } = useFetch(() => reportApi.dashboard(), []);

  // Live: refresh when orders, tables or bills change.
  const timer = useRef(null);
  const refresh = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => reload(), 800);
  }, [reload]);
  useEffect(() => {
    if (!socket) return undefined;
    const events = ['order:created', 'order:updated', 'table:updated', 'bill:updated', 'connect'];
    events.forEach((e) => socket.on(e, refresh));
    return () => events.forEach((e) => socket.off(e, refresh));
  }, [socket, refresh]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const firstName = user.name.split(' ')[0];
  const header = (
    <PageHeader
      title="Dashboard"
      subtitle={`Here's what's happening at your restaurant today, ${firstName}.`}
      actions={<span className="rm-text-muted">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</span>}
    />
  );

  if (loading && !data) return <>{header}<LoadingSkeleton rows={4} height={100} /></>;
  if (error) return <>{header}<div className="card"><div className="card-body"><ErrorState error={error} onRetry={reload} /></div></div></>;

  const showMoney = data.revenue !== undefined;
  const noActivityYet = data.orders.today === 0 && data.orders.yesterday === 0 && !data.recentOrders.length;

  return (
    <>
      {header}

      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3"><StatCard label="Today's Orders" value={data.orders.today} icon={ClipboardList} hint={comparison(data.orders.today, data.orders.yesterday)} /></div>
        {showMoney && (
          <div className="col-6 col-xl-3"><StatCard label="Today's Revenue" value={formatINR(data.revenue.today)} icon={IndianRupee} hint={comparison(data.revenue.today, data.revenue.yesterday) || 'Payments collected'} /></div>
        )}
        <div className="col-6 col-xl-3"><StatCard label="Active Tables" value={`${data.tables.occupied} / ${data.tables.total}`} icon={Utensils} hint="Occupied now" /></div>
        <div className="col-6 col-xl-3">
          <StatCard label="Pending Orders" value={data.pendingOrders.new} icon={Clock} hint={`${data.pendingOrders.inProgress} in the kitchen`} />
        </div>
      </div>

      {noActivityYet ? (
        <div className="card">
          <div className="card-body">
            <EmptyState
              icon={LayoutDashboard}
              title="No orders yet"
              description="Live orders, revenue and table activity will appear here once guests start ordering from your table QR codes."
              action={<Link to="/admin/tables" className="btn btn-primary">Set up tables & QR codes</Link>}
            />
          </div>
        </div>
      ) : (
        <div className="row g-4">
          {showMoney && (
            <div className="col-12 col-xl-8">
              <div className="card h-100">
                <div className="card-body">
                  <h2 className="rm-card-title mb-3">Sales overview · last 7 days</h2>
                  <BarChart ariaLabel="Payments collected, last 7 days" formatValue={(p) => `₹${Math.round(p / 100).toLocaleString('en-IN')}`} data={data.salesLast7Days.map((d) => ({ label: dayLabel(d.period), value: d.net, tooltipLabel: new Date(`${d.period}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }))} />
                </div>
              </div>
            </div>
          )}
          <div className={`col-12 ${showMoney ? 'col-xl-4' : 'col-xl-6'}`}>
            <div className="card h-100">
              <div className="card-body">
                <h2 className="rm-card-title mb-3">Today's order status</h2>
                <ul className="list-unstyled mb-0">
                  {['new', 'accepted', 'preparing', 'ready', 'served', 'completed', 'cancelled'].map((s) => (
                    <li key={s} className="d-flex align-items-center justify-content-between py-2 border-bottom">
                      <StatusBadge status={s} label={ORDER_STATUS_META[s].label} tone={ORDER_STATUS_META[s].tone} />
                      <span className="fw-semibold">{data.statusCounts[s]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="col-12 col-xl-6">
            <div className="card h-100">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="rm-card-title mb-0">Recent orders</h2>
                  <Link to="/admin/orders" className="rm-text-sm">View all</Link>
                </div>
                {data.recentOrders.length ? (
                  <ul className="list-unstyled mb-0">
                    {data.recentOrders.map((o) => (
                      <li key={o._id} className="d-flex align-items-center gap-2 py-2 border-bottom">
                        <Link to={`/admin/orders?order=${o._id}`} className="fw-semibold">#{o.orderNumber}</Link>
                        <span className="rm-text-muted flex-grow-1 text-truncate">Table {o.tableNumber} · {o.customerName}</span>
                        {o.grandTotal !== undefined && <span className="fw-semibold">{formatINR(o.grandTotal)}</span>}
                        <StatusBadge status={o.status} label={ORDER_STATUS_META[o.status].label} tone={ORDER_STATUS_META[o.status].tone} />
                        <span className="rm-text-sm rm-text-muted text-nowrap d-none d-sm-inline">{timeAgo(o.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="rm-text-muted mb-0">No orders yet.</p>}
              </div>
            </div>
          </div>

          <div className="col-12 col-xl-6">
            <div className="card h-100">
              <div className="card-body">
                <h2 className="rm-card-title mb-3">Top selling · last 7 days</h2>
                {data.topProducts.length ? (
                  <ol className="list-unstyled mb-0">
                    {data.topProducts.map((p, i) => (
                      <li key={p.productId} className="d-flex align-items-center gap-2 py-2 border-bottom">
                        <span className="rm-text-muted" style={{ width: 18 }}>{i + 1}</span>
                        <FoodTypeBadge type={p.foodType} />
                        <span className="flex-grow-1 text-truncate">{p.name}</span>
                        <span className="fw-semibold">× {p.quantity}</span>
                      </li>
                    ))}
                  </ol>
                ) : <p className="rm-text-muted mb-0">No sales yet.</p>}
              </div>
            </div>
          </div>

          <div className="col-12 col-xl-6">
            <div className="card h-100">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="rm-card-title mb-0">Table occupancy</h2>
                  <Link to="/admin/tables" className="rm-text-sm">Tables</Link>
                </div>
                {data.tables.total ? (
                  <>
                    <div className="rm-metric">{Math.round((data.tables.occupied / data.tables.total) * 100)}%</div>
                    <div className="rm-occupancy" role="img" aria-label={`${data.tables.occupied} of ${data.tables.total} tables occupied`}>
                      <span style={{ width: `${(data.tables.occupied / data.tables.total) * 100}%` }} />
                    </div>
                    <div className="rm-text-muted mt-2">{data.tables.occupied} occupied · {data.tables.total - data.tables.occupied} available</div>
                  </>
                ) : <p className="rm-text-muted mb-0">No tables yet.</p>}
              </div>
            </div>
          </div>

          {showMoney && (
            <div className="col-12 col-xl-6">
              <div className="card h-100">
                <div className="card-body">
                  <h2 className="rm-card-title mb-3">Payment summary · today</h2>
                  <ul className="list-unstyled mb-0">
                    {data.paymentsToday.map((m) => (
                      <li key={m.method} className="d-flex justify-content-between py-2 border-bottom">
                        <span>{METHOD_LABELS[m.method]} <span className="rm-text-muted rm-text-sm">({m.count})</span></span>
                        <span className="fw-semibold">{formatINR(m.net)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
