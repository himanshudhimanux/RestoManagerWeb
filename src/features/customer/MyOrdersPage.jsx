import { Link } from 'react-router-dom';
import { ChevronRight, ReceiptText } from 'lucide-react';
import CustomerHeader from './components/CustomerHeader';
import { useCustomer } from './CustomerContext';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import useFetch from '../../hooks/useFetch';
import { customerApi } from '../../api/customer.api';
import { formatINR } from '../../utils/money';

const STATUS = {
  new: { label: 'Received', tone: 'warning' },
  accepted: { label: 'Accepted', tone: 'info' },
  preparing: { label: 'Preparing', tone: 'info' },
  ready: { label: 'Ready', tone: 'success' },
  served: { label: 'Served', tone: 'success' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

export default function MyOrdersPage() {
  const { qrToken, session } = useCustomer();
  const { data: orders, loading, error, reload } = useFetch(() => customerApi.orders(), []);
  const base = `/m/${qrToken}`;

  let content;
  if (loading && !orders) content = <div className="p-3"><LoadingSkeleton rows={3} height={72} /></div>;
  else if (error) content = <ErrorState error={error} onRetry={reload} />;
  else if (!orders.length) {
    content = (
      <EmptyState
        icon={ReceiptText}
        title="No orders yet"
        description="Orders you place at this table will appear here."
        action={<Link to={base} className="btn btn-primary">Browse menu</Link>}
      />
    );
  } else {
    content = (
      <main className="rm-cust-main rm-cust-main-with-action">
        <div className="rm-cust-action">
          <Link to={`${base}/bill`} className="btn btn-primary btn-lg w-100">View bill &amp; pay</Link>
        </div>
        <ul className="rm-cust-card list-unstyled p-0 overflow-hidden">
          {orders.map((order) => {
            const status = STATUS[order.status] || { label: order.status, tone: 'neutral' };
            const count = order.items.reduce((n, i) => n + i.quantity, 0);
            return (
              <li key={order._id} className="border-bottom">
                <Link to={`${base}/orders/${order._id}`} className="rm-order-row">
                  <div className="min-w-0 flex-grow-1">
                    <div className="fw-semibold">Order #{order.orderNumber}</div>
                    <div className="rm-text-sm rm-text-muted">
                      {count} item{count === 1 ? '' : 's'} · {formatINR(order.pricing.grandTotal)} ·{' '}
                      {new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                    </div>
                  </div>
                  <StatusBadge status={order.status} label={status.label} tone={status.tone} />
                  <ChevronRight size={18} className="rm-text-muted" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
    );
  }

  return (
    <>
      <CustomerHeader restaurant={session.restaurant} table={session.table} backTo={base} title="My Orders" showOrders={false} />
      {content}
    </>
  );
}
