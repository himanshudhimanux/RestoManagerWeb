import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BadgePercent, CheckCircle2, DoorOpen, FileDown, HandCoins, Plus, Undo2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import FoodTypeBadge from '../../components/common/FoodTypeBadge';
import PriceBreakdown from '../../components/common/PriceBreakdown';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import LoadingButton from '../../components/common/LoadingButton';
import RecordPaymentModal from './RecordPaymentModal';
import ApplyDiscountModal from './ApplyDiscountModal';
import RefundModal from './RefundModal';
import FreeTableDialog from '../tables/FreeTableDialog';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import { useSocketEvent } from '../../realtime/RealtimeProvider';
import { billingApi } from '../../api/billing.api';
import { downloadFile } from '../../utils/download';
import { formatINR } from '../../utils/money';
import { formatDateTime, formatTime, timeAgo } from '../../utils/time';
import { getErrorMessage } from '../../utils/apiError';
import { ORDER_STATUS_META, itemOptions } from '../orders/orderUi';
import { BILLING_ADMIN_ROLES, METHOD_LABELS, paymentBadge } from './billingUi';

/** One table session's current bill: discount, payments, settlement, invoices. */
export default function BillPage() {
  const { sessionId } = useParams();
  const { user } = useAuth();
  const isAdmin = BILLING_ADMIN_ROLES.includes(user.role);
  const { data: bill, setData, loading, error, reload } = useFetch(() => billingApi.bill(sessionId), [sessionId]);

  const [showPayment, setShowPayment] = useState(false);
  const [showDiscount, setShowDiscount] = useState(false);
  const [refundPayment, setRefundPayment] = useState(null);
  const [freeOpen, setFreeOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [downloading, setDownloading] = useState(null);

  // Live: online payments, kitchen progress and new orders on this table.
  const timer = useRef(null);
  const refresh = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => reload(), 300);
  }, [reload]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useSocketEvent('bill:updated', (e) => e.sessionId === sessionId && refresh());
  useSocketEvent('order:created', refresh);
  useSocketEvent('order:updated', refresh);
  useSocketEvent('connect', refresh);

  const download = async (invoice) => {
    setDownloading(invoice._id);
    try {
      await downloadFile(billingApi.invoicePdfUrl(invoice._id), `${invoice.invoiceNumber}.pdf`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading(null);
    }
  };

  const removeDiscount = async () => {
    setRemoving(true);
    try {
      setData(await billingApi.removeDiscount(sessionId));
      toast.success('Discount removed');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  if (loading && !bill) return <LoadingSkeleton rows={6} height={60} />;
  if (error) return <div className="card"><div className="card-body"><ErrorState error={error} onRetry={reload} /></div></div>;

  const hasOrders = bill.orders.length > 0;
  const settled = !hasOrders && bill.invoices.length > 0;
  const isOpen = bill.session.status === 'open';

  return (
    <>
      <Link to="/admin/billing" className="d-inline-flex align-items-center gap-1 rm-text-muted mb-2">
        <ArrowLeft size={15} aria-hidden="true" /> Billing &amp; Payments
      </Link>
      <PageHeader
        title={`Table ${bill.session.tableNumber} · Bill`}
        subtitle={`Seated since ${formatDateTime(bill.session.startedAt)}${isOpen ? '' : ' · table freed'}`}
        actions={
          isOpen && (
            <button type="button" className="btn btn-light" onClick={() => setFreeOpen(true)}>
              <DoorOpen size={16} aria-hidden="true" /> Free table
            </button>
          )
        }
      />

      {bill.session.billRequest && (
        <div className="alert alert-success py-2" role="status">
          <HandCoins size={18} className="flex-shrink-0 mt-1" aria-hidden="true" />
          <span>
            <strong>{bill.session.billRequest.customerName || 'A guest'} asked for the bill</strong>{' '}
            {timeAgo(bill.session.billRequest.requestedAt)}:{' '}
            {bill.session.billRequest.preference === 'table' ? 'bring the bill to the table.' : 'they will pay at the counter.'}
          </span>
        </div>
      )}

      <div className="row g-4">
        <div className="col-12 col-xl-7">
          <div className="card">
            <div className="card-body">
              <h2 className="rm-card-title mb-3">Orders on this bill</h2>
              {!hasOrders ? (
                <p className="rm-text-muted mb-0">{settled ? 'Everything on this table has been paid.' : 'No orders yet.'}</p>
              ) : (
                bill.orders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  return (
                    <div key={order._id} className="rm-bill-order">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <span className="fw-semibold">#{order.orderNumber} · {order.customerName} · {formatTime(order.createdAt)}</span>
                        <StatusBadge status={order.status} label={meta.label} tone={meta.tone} />
                      </div>
                      <ul className="rm-drawer-items">
                        {order.items.map((item) => (
                          <li key={item._id}>
                            <span className="mt-1"><FoodTypeBadge type={item.foodType} /></span>
                            <div className="min-w-0 flex-grow-1">
                              <div>{item.quantity} × {item.name} <span className="rm-text-muted rm-text-sm">@ {formatINR(item.unitPrice)}</span></div>
                              {itemOptions(item) && <div className="rm-text-sm rm-text-muted">{itemOptions(item)}</div>}
                            </div>
                            <span className="text-nowrap">{formatINR(item.lineTotal)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {bill.invoices.length > 0 && (
            <div className="card mt-4">
              <div className="card-body">
                <h2 className="rm-card-title mb-3">Invoices</h2>
                <ul className="list-unstyled mb-0">
                  {bill.invoices.map((inv) => (
                    <li key={inv._id} className="d-flex align-items-center justify-content-between gap-2 py-2 border-bottom">
                      <span>
                        <span className="fw-semibold d-block">{inv.invoiceNumber}</span>
                        <span className="rm-text-sm rm-text-muted">{formatDateTime(inv.issuedAt)} · {formatINR(inv.grandTotal)}</span>
                      </span>
                      <LoadingButton className="btn btn-light btn-sm" loading={downloading === inv._id} onClick={() => download(inv)}>
                        <FileDown size={15} aria-hidden="true" /> PDF
                      </LoadingButton>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        <div className="col-12 col-xl-5">
          <div className="card">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h2 className="rm-card-title mb-0">Bill summary</h2>
                {hasOrders && !bill.discount && (
                  <button type="button" className="btn btn-light btn-sm" onClick={() => setShowDiscount(true)}>
                    <BadgePercent size={15} aria-hidden="true" /> Discount
                  </button>
                )}
              </div>

              {bill.discount && (
                <div className="rm-discount-chip mb-3">
                  <BadgePercent size={16} aria-hidden="true" />
                  <span className="flex-grow-1 min-w-0">
                    <span className="fw-semibold">{bill.discount.name}</span>
                    {bill.discount.reason && <span className="rm-text-sm d-block text-truncate">{bill.discount.reason}</span>}
                  </span>
                  <LoadingButton className="btn btn-light btn-icon btn-sm" loading={removing} onClick={removeDiscount} aria-label="Remove discount">
                    <X size={15} />
                  </LoadingButton>
                </div>
              )}

              {hasOrders ? <PriceBreakdown pricing={bill.pricing} /> : <p className="rm-text-muted mb-0">Nothing to bill.</p>}

              {hasOrders && (
                <dl className="rm-bill mt-2">
                  <div><dt>Paid</dt><dd>{formatINR(bill.paid)}</dd></div>
                  <div className="rm-bill-total">
                    <dt>{bill.balance < 0 ? 'Overpaid' : 'Balance due'}</dt>
                    <dd className={bill.balance > 0 ? 'text-danger' : 'text-success'}>{formatINR(Math.abs(bill.balance))}</dd>
                  </div>
                </dl>
              )}

              {settled && (
                <div className="rm-settled mt-2"><CheckCircle2 size={20} aria-hidden="true" /> Bill settled</div>
              )}

              {hasOrders && bill.balance > 0 && (
                <button type="button" className="btn btn-primary btn-lg w-100 mt-3" onClick={() => setShowPayment(true)}>
                  <Plus size={18} aria-hidden="true" /> Record payment
                </button>
              )}
            </div>
          </div>

          <div className="card mt-4">
            <div className="card-body">
              <h2 className="rm-card-title mb-3">Payments on this bill</h2>
              {!bill.payments.length ? (
                <p className="rm-text-muted mb-0">No payments yet. Customers can also pay online from their phone if enabled.</p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {bill.payments.map((p) => {
                    const badge = paymentBadge(p);
                    return (
                      <li key={p._id} className="d-flex align-items-center justify-content-between gap-2 py-2 border-bottom">
                        <span className="min-w-0">
                          <span className="fw-semibold d-block">{METHOD_LABELS[p.method]} · {formatINR(p.amount)}</span>
                          <span className="rm-text-sm rm-text-muted">
                            {formatTime(p.capturedAt || p.createdAt)}{p.reference ? ` · Ref ${p.reference}` : ''}
                            {p.refundedAmount > 0 ? ` · refunded ${formatINR(p.refundedAmount)}` : ''}
                          </span>
                        </span>
                        <span className="d-flex align-items-center gap-2">
                          <StatusBadge status={p.status} label={badge.label} tone={badge.tone} />
                          {isAdmin && p.refundedAmount < p.amount && (
                            <button type="button" className="btn btn-light btn-icon btn-sm" onClick={() => setRefundPayment(p)} aria-label="Refund payment">
                              <Undo2 size={15} />
                            </button>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      <RecordPaymentModal
        show={showPayment}
        sessionId={sessionId}
        balance={bill.balance}
        onClose={() => setShowPayment(false)}
        onRecorded={(result) => {
          setShowPayment(false);
          setData(result.bill);
        }}
      />
      <ApplyDiscountModal
        show={showDiscount}
        sessionId={sessionId}
        canManual={isAdmin}
        onClose={() => setShowDiscount(false)}
        onApplied={(updated) => {
          setShowDiscount(false);
          setData(updated);
        }}
      />
      <RefundModal
        payment={refundPayment}
        onClose={() => setRefundPayment(null)}
        onRefunded={() => {
          setRefundPayment(null);
          reload();
        }}
      />
      <FreeTableDialog
        table={freeOpen ? { _id: bill.session.tableId, number: bill.session.tableNumber } : null}
        onClose={() => setFreeOpen(false)}
        onFreed={() => {
          setFreeOpen(false);
          reload();
        }}
      />
    </>
  );
}
