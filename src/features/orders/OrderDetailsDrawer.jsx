import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Printer, Receipt, X, XCircle } from 'lucide-react';
import { BILLING_ROLES } from '../billing/billingUi';
import toast from 'react-hot-toast';
import StatusBadge from '../../components/common/StatusBadge';
import FoodTypeBadge from '../../components/common/FoodTypeBadge';
import PriceBreakdown from '../../components/common/PriceBreakdown';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import LoadingButton from '../../components/common/LoadingButton';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import { useSocketEvent } from '../../realtime/RealtimeProvider';
import { orderApi } from '../../api/order.api';
import { formatINR } from '../../utils/money';
import { formatDateTime, formatTime } from '../../utils/time';
import { getErrorMessage } from '../../utils/apiError';
import { ITEM_STATUS_META, ORDER_STATUS_META, PAYMENT_STATUS_META, canCancel, itemOptions, nextAction } from './orderUi';
import { printKot } from './printKot';

/**
 * Right-side drawer on desktop, full screen on mobile (DESIGN.md §7).
 * Refreshes live when the order changes.
 */
export default function OrderDetailsDrawer({ orderId, onClose, onCancel, onChanged }) {
  const { user, restaurant } = useAuth();
  const panelRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const { data: order, setData, loading, error, reload } = useFetch(() => (orderId ? orderApi.get(orderId) : Promise.resolve(null)), [orderId]);

  useSocketEvent('order:updated', (event) => {
    if (event.orderId === orderId) reload();
  });

  useEffect(() => {
    if (!orderId) return undefined;
    const previous = document.activeElement;
    panelRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [orderId, onClose]);

  if (!orderId) return null;

  const next = order && nextAction(order.status, user.role);

  const advance = async () => {
    setBusy(true);
    try {
      const updated = await orderApi.setStatus(order._id, next.status);
      setData(updated);
      onChanged?.(updated);
      toast.success(`Order #${updated.orderNumber}: ${ORDER_STATUS_META[updated.status].label}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
      reload();
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (loading && !order) body = <div className="p-4"><LoadingSkeleton rows={6} height={40} /></div>;
  else if (error) body = <ErrorState error={error} onRetry={reload} />;
  else if (order) {
    const status = ORDER_STATUS_META[order.status];
    const payment = PAYMENT_STATUS_META[order.paymentStatus];
    body = (
      <>
        <div className="rm-drawer-body">
          <div className="d-flex flex-wrap gap-2 mb-3">
            <StatusBadge status={order.status} label={status.label} tone={status.tone} />
            <StatusBadge status={order.paymentStatus} label={payment.label} tone={payment.tone} />
          </div>

          <dl className="rm-detail-grid">
            <div><dt>Customer</dt><dd>{order.customer.name}</dd></div>
            <div><dt>Mobile</dt><dd>{order.customer.mobile}</dd></div>
            <div><dt>Table</dt><dd>{order.tableNumber}</dd></div>
            <div><dt>Placed</dt><dd>{formatDateTime(order.createdAt)}</dd></div>
          </dl>

          {order.status === 'cancelled' && order.cancelReason && (
            <div className="alert alert-danger py-2"><XCircle size={18} className="flex-shrink-0 mt-1" aria-hidden="true" /><span>Cancelled: {order.cancelReason}</span></div>
          )}

          <h3 className="rm-card-title mt-4 mb-2">Items</h3>
          <ul className="rm-drawer-items">
            {order.items.map((item) => {
              const meta = ITEM_STATUS_META[item.status];
              const options = itemOptions(item);
              return (
                <li key={item._id}>
                  <span className="mt-1"><FoodTypeBadge type={item.foodType} /></span>
                  <div className="min-w-0 flex-grow-1">
                    <div><strong>{item.quantity} ×</strong> {item.name}</div>
                    {options && <div className="rm-text-sm rm-text-muted">{options}</div>}
                    {item.instructions && <div className="rm-kds-note mt-1">{item.instructions}</div>}
                  </div>
                  <div className="text-end">
                    <div className="text-nowrap">{formatINR(item.lineTotal)}</div>
                    <StatusBadge status={item.status} label={meta.label} tone={meta.tone} />
                  </div>
                </li>
              );
            })}
          </ul>
          {order.instructions && <div className="rm-kds-note mt-2">Order note: {order.instructions}</div>}

          <h3 className="rm-card-title mt-4 mb-2">Bill</h3>
          <PriceBreakdown pricing={order.pricing} />

          <h3 className="rm-card-title mt-4 mb-2">Timeline</h3>
          <ol className="rm-history">
            {order.statusHistory.map((h, i) => (
              <li key={`${h.status}-${i}`}>
                <span className="fw-semibold">{ORDER_STATUS_META[h.status]?.label || h.status}</span>
                <span className="rm-text-muted rm-text-sm">{formatTime(h.at)}{h.note ? ` · ${h.note}` : ''}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="rm-drawer-footer">
          <button type="button" className="btn btn-light" onClick={() => printKot(order, restaurant?.name || '')}>
            <Printer size={16} aria-hidden="true" /> Print KOT
          </button>
          {BILLING_ROLES.includes(user.role) && order.status !== 'cancelled' && (
            <Link to={`/admin/billing/sessions/${order.tableSessionId}`} className="btn btn-light" onClick={onClose}>
              <Receipt size={16} aria-hidden="true" /> {order.invoiceId ? 'View bill' : 'Generate Bill'}
            </Link>
          )}
          {canCancel(order.status, user.role) && (
            <button type="button" className="btn btn-light text-danger" onClick={() => onCancel(order)}>
              {order.status === 'new' ? 'Reject' : 'Cancel'}
            </button>
          )}
          {next && (
            <LoadingButton className="btn btn-primary ms-auto" loading={busy} onClick={advance}>
              {next.label}
            </LoadingButton>
          )}
        </div>
      </>
    );
  }

  return createPortal(
    <div className="rm-drawer-root">
      <div className="rm-drawer-backdrop" onClick={onClose} aria-hidden="true" />
      <aside className="rm-drawer" role="dialog" aria-modal="true" aria-label="Order details" tabIndex={-1} ref={panelRef}>
        <div className="rm-drawer-header">
          <h2 className="rm-section-title mb-0">{order ? `Order #${order.orderNumber}` : 'Order'}</h2>
          <button type="button" className="btn btn-light btn-icon ms-auto" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {body}
      </aside>
    </div>,
    document.body,
  );
}
