import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, ReceiptText, Store } from 'lucide-react';
import CustomerHeader from './components/CustomerHeader';
import OrderTimeline from './components/OrderTimeline';
import PriceBreakdown from '../../components/common/PriceBreakdown';
import { useCustomer, useCustomerEvent } from './CustomerContext';
import ReadyAlertOptIn from './components/ReadyAlertOptIn';
import FoodTypeBadge from '../../components/common/FoodTypeBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import useFetch from '../../hooks/useFetch';
import { customerApi } from '../../api/customer.api';
import { formatINR } from '../../utils/money';

const FINAL_STATUSES = ['served', 'completed', 'cancelled'];
const STATUS_LABELS = {
  new: 'Order received',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  served: 'Served',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
const FALLBACK_POLL_MS = 30000;

function OrderItems({ items }) {
  return (
    <ul className="rm-order-items">
      {items.map((item) => (
        <li key={item._id}>
          <span className="mt-1"><FoodTypeBadge type={item.foodType} /></span>
          <div className="min-w-0 flex-grow-1">
            <div>
              <span className="fw-semibold">{item.quantity} × </span>
              {item.name}
            </div>
            {(item.variant || item.addOns.length > 0) && (
              <div className="rm-text-sm rm-text-muted">
                {[item.variant?.name, ...item.addOns.map((a) => a.name)].filter(Boolean).join(', ')}
              </div>
            )}
            {item.instructions && <div className="rm-text-sm rm-text-muted">Note: {item.instructions}</div>}
          </div>
          <span className="text-nowrap">{formatINR(item.lineTotal)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Order confirmation (right after placing) and live order tracking. */
export default function OrderStatusPage() {
  const { orderId } = useParams();
  const location = useLocation();
  const { qrToken, session, connected } = useCustomer();
  const [showConfirmation, setShowConfirmation] = useState(Boolean(location.state?.justPlaced));
  const { data: order, setData, loading, error, reload } = useFetch(() => customerApi.order(orderId), [orderId]);

  const isFinal = order ? FINAL_STATUSES.includes(order.status) : false;

  // Real-time status updates (Socket.IO). Re-syncs after every (re)connect, and a
  // slow poll remains as a safety net if the socket cannot connect (e.g. strict networks).
  const refresh = () => customerApi.order(orderId).then(setData).catch(() => {});
  useCustomerEvent('order:updated', (event) => event.orderId === orderId && refresh());
  useCustomerEvent('connect', () => !isFinal && refresh());
  useEffect(() => {
    if (isFinal || connected) return undefined;
    const fallback = setInterval(() => {
      if (document.visibilityState === 'visible') customerApi.order(orderId).then(setData).catch(() => {});
    }, FALLBACK_POLL_MS);
    return () => clearInterval(fallback);
  }, [orderId, isFinal, connected, setData]);

  const base = `/m/${qrToken}`;

  let content;
  if (loading && !order) content = <div className="p-3"><LoadingSkeleton rows={4} height={80} /></div>;
  else if (error) content = <ErrorState error={error} onRetry={reload} />;
  else if (showConfirmation) {
    content = (
      <main className="rm-cust-main rm-cust-main-with-action">
        <section className="rm-cust-card text-center py-4">
          <CheckCircle2 size={56} className="text-success mb-3" aria-hidden="true" />
          <h1 className="rm-auth-title">Your order has been placed!</h1>
          <p className="rm-text-muted mb-3">The kitchen will start preparing it shortly.</p>
          <div className="rm-order-number">Order #{order.orderNumber}</div>
          <div className="rm-text-muted mt-1">{session.restaurant.name} · Table {order.tableNumber}</div>
        </section>
        <section className="rm-cust-card">
          <h2 className="rm-card-title mb-2">Order summary</h2>
          <OrderItems items={order.items} />
          <div className="d-flex justify-content-between fw-semibold border-top pt-2 mt-2">
            <span>Grand total</span>
            <span>{formatINR(order.pricing.grandTotal)}</span>
          </div>
        </section>
        <section className="rm-cust-card d-flex align-items-center gap-3">
          <span className="rm-pay-icon" aria-hidden="true"><Store size={20} /></span>
          <div>
            <div className="fw-semibold">Pay when you&apos;re done: online or at the counter</div>
            <div className="rm-text-sm rm-text-muted">Current status: {STATUS_LABELS[order.status] || order.status}</div>
          </div>
        </section>
        <ReadyAlertOptIn />
        <div className="rm-cust-action">
          <button type="button" className="btn btn-primary btn-lg w-100" onClick={() => setShowConfirmation(false)}>
            Track Order
          </button>
        </div>
      </main>
    );
  } else {
    content = (
      <main className="rm-cust-main rm-cust-main-with-action">
        <section className="rm-cust-card">
          <div className="d-flex justify-content-between align-items-start mb-3">
            <div>
              <div className="rm-order-number">Order #{order.orderNumber}</div>
              <div className="rm-text-sm rm-text-muted">
                Placed at {new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
              </div>
            </div>
            <span className="rm-text-sm rm-text-muted">Table {order.tableNumber}</span>
          </div>
          <OrderTimeline status={order.status} history={order.statusHistory} />
          {!FINAL_STATUSES.includes(order.status) && (
            <p className="rm-text-sm rm-text-muted mb-0 mt-3">This page updates automatically.</p>
          )}
        </section>
        {!FINAL_STATUSES.includes(order.status) && order.status !== 'ready' && <ReadyAlertOptIn />}
        <section className="rm-cust-card">
          <h2 className="rm-card-title mb-2">Items</h2>
          <OrderItems items={order.items} />
          {order.instructions && <p className="rm-text-sm rm-text-muted mb-0 mt-2">Kitchen note: {order.instructions}</p>}
        </section>
        <section className="rm-cust-card">
          <h2 className="rm-card-title mb-3">Bill summary</h2>
          <PriceBreakdown pricing={order.pricing} />
          <Link to={`${base}/bill`} className="btn btn-light w-100 mt-3">View bill · Pay online or ask for the bill</Link>
        </section>
        <div className="rm-cust-action d-flex gap-2">
          <Link to={`${base}/orders`} className="btn btn-light btn-lg flex-fill">
            <ReceiptText size={18} aria-hidden="true" /> My orders
          </Link>
          <Link to={base} className="btn btn-primary btn-lg flex-fill">Order more</Link>
        </div>
      </main>
    );
  }

  return (
    <>
      <CustomerHeader restaurant={session.restaurant} table={session.table} backTo={base} title="Your Order" />
      {content}
    </>
  );
}
