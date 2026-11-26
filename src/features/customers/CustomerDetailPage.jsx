import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Phone, ReceiptText, ShoppingBag, Wallet } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import useFetch from '../../hooks/useFetch';
import { customerApi } from '../../api/people.api';
import { formatINR } from '../../utils/money';
import { formatDateTime } from '../../utils/time';
import { ORDER_STATUS_META } from '../orders/orderUi';
import { getInitials } from '../../utils/roles';

export default function CustomerDetailPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(() => customerApi.get(id), [id]);

  if (loading && !data) return <LoadingSkeleton rows={6} height={56} />;
  if (error) return <div className="card"><div className="card-body"><ErrorState error={error} onRetry={reload} /></div></div>;

  const { customer, orders, visits, favourites } = data;
  return (
    <>
      <Link to="/admin/customers" className="d-inline-flex align-items-center gap-1 rm-text-muted mb-2">
        <ArrowLeft size={15} aria-hidden="true" /> Customers
      </Link>
      <PageHeader title={customer.name} subtitle={`Customer since ${formatDateTime(customer.firstVisitAt)}`} />

      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3"><StatCard label="Total spent" value={formatINR(customer.totalSpent)} icon={Wallet} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Orders" value={customer.totalOrders} icon={ShoppingBag} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Visits" value={customer.visitCount} icon={CalendarDays} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Last visit" value={new Date(customer.lastVisitAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} icon={ReceiptText} /></div>
      </div>

      <div className="row g-4">
        <div className="col-12 col-xl-4">
          <div className="card">
            <div className="card-body">
              <div className="d-flex align-items-center gap-3 mb-3">
                <span className="rm-avatar" style={{ width: 48, height: 48, fontSize: 16 }} aria-hidden="true">{getInitials(customer.name)}</span>
                <div>
                  <div className="rm-card-title">{customer.name}</div>
                  <div className="rm-text-muted d-flex align-items-center gap-1"><Phone size={14} aria-hidden="true" /> {customer.mobile}</div>
                </div>
              </div>
              <h2 className="rm-card-title mb-2">Favourite items</h2>
              {favourites.length ? (
                <ul className="list-unstyled mb-0">
                  {favourites.map((f) => <li key={f.productId} className="d-flex justify-content-between py-1"><span>{f.name}</span><span className="rm-text-muted">× {f.quantity}</span></li>)}
                </ul>
              ) : <p className="rm-text-muted mb-0">No orders yet.</p>}
            </div>
          </div>
          <div className="card mt-4">
            <div className="card-body">
              <h2 className="rm-card-title mb-2">Visit history</h2>
              {visits.length ? (
                <ul className="list-unstyled mb-0">
                  {visits.map((v) => <li key={v._id} className="d-flex justify-content-between py-1 border-bottom"><span>Table {v.tableNumber}</span><span className="rm-text-sm rm-text-muted">{formatDateTime(v.startedAt)}</span></li>)}
                </ul>
              ) : <p className="rm-text-muted mb-0">No visits recorded.</p>}
            </div>
          </div>
        </div>
        <div className="col-12 col-xl-8">
          <div className="card rm-table-card">
            <div className="card-body">
              <h2 className="rm-card-title p-3 mb-0">Order history</h2>
              {orders.length ? (
                <div className="table-responsive">
                  <table className="table rm-table">
                    <thead><tr><th>Order</th><th>Date</th><th>Table</th><th>Items</th><th>Amount</th><th>Status</th></tr></thead>
                    <tbody>
                      {orders.map((o) => {
                        const meta = ORDER_STATUS_META[o.status];
                        return (
                          <tr key={o._id}>
                            <td className="rm-cell-title"><Link to={`/admin/orders?order=${o._id}`}>#{o.orderNumber}</Link></td>
                            <td className="rm-text-sm text-nowrap">{formatDateTime(o.createdAt)}</td>
                            <td>{o.tableNumber}</td>
                            <td className="rm-text-sm" style={{ maxWidth: 260 }}><div className="text-truncate">{o.itemsSummary}</div></td>
                            <td className="fw-semibold">{formatINR(o.grandTotal)}</td>
                            <td><StatusBadge status={o.status} label={meta.label} tone={meta.tone} /></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : <p className="rm-text-muted px-3 pb-3 mb-0">No orders yet.</p>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
