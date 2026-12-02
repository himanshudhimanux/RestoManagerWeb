import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CreditCard, FileDown, HandCoins, Receipt, Store } from 'lucide-react';
import toast from 'react-hot-toast';
import CustomerHeader from './components/CustomerHeader';
import { useCustomer, useCustomerEvent } from './CustomerContext';
import PriceBreakdown from '../../components/common/PriceBreakdown';
import FoodTypeBadge from '../../components/common/FoodTypeBadge';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import LoadingButton from '../../components/common/LoadingButton';
import useFetch from '../../hooks/useFetch';
import { customerApi } from '../../api/customer.api';
import { formatINR } from '../../utils/money';
import { saveBlob } from '../../utils/download';
import loadScript from '../../utils/loadScript';
import { getErrorMessage } from '../../utils/apiError';

const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

/** The table's bill: items, totals, online payment (Razorpay) and invoice download. */
export default function CustomerBillPage() {
  const { qrToken, session } = useCustomer();
  const { data: bill, setData, loading, error, reload } = useFetch(() => customerApi.bill(), []);
  const [paying, setPaying] = useState(false);
  const [downloading, setDownloading] = useState(null);
  const base = `/m/${qrToken}`;

  // Live: payments taken at the counter, discounts, new orders at the table.
  const refresh = useCallback(() => customerApi.bill().then(setData).catch(() => {}), [setData]);
  useCustomerEvent('bill:updated', refresh);
  useCustomerEvent('order:updated', refresh);
  useCustomerEvent('connect', refresh);

  const [requesting, setRequesting] = useState(null);
  const requestBill = async (preference) => {
    setRequesting(preference);
    try {
      setData(await customerApi.requestBill(preference));
      toast.success(preference === 'table' ? "We'll bring the bill to your table." : 'Please pay at the counter. Your bill is ready.');
    } catch (err) {
      toast.error(getErrorMessage(err));
      refresh();
    } finally {
      setRequesting(null);
    }
  };

  const payOnline = async () => {
    setPaying(true);
    try {
      const [checkout] = await Promise.all([customerApi.startPayment(), loadScript(CHECKOUT_SRC)]);
      const rzp = new window.Razorpay({
        key: checkout.keyId,
        order_id: checkout.razorpayOrderId,
        amount: checkout.amount,
        currency: checkout.currency,
        name: checkout.restaurantName,
        description: `Table ${bill.tableNumber} bill`,
        prefill: checkout.prefill,
        theme: { color: '#EA580C' },
        // The server confirms the payment with Razorpay; this callback only passes the ids along.
        handler: async (response) => {
          try {
            const updated = await customerApi.verifyPayment({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setData(updated);
            toast.success('Payment successful. Thank you!');
          } catch (err) {
            toast.error(getErrorMessage(err));
            refresh();
          } finally {
            setPaying(false);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      });
      rzp.on('payment.failed', (resp) => {
        toast.error(resp?.error?.description || 'Payment failed. Please try again.');
      });
      rzp.open();
    } catch (err) {
      toast.error(err.response ? getErrorMessage(err) : err.message);
      setPaying(false);
    }
  };

  const downloadInvoice = async (invoice) => {
    setDownloading(invoice._id);
    try {
      saveBlob(await customerApi.invoicePdf(invoice._id), `${invoice.invoiceNumber}.pdf`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading(null);
    }
  };

  let content;
  if (loading && !bill) content = <div className="p-3"><LoadingSkeleton rows={4} height={80} /></div>;
  else if (error) content = <ErrorState error={error} onRetry={reload} />;
  else {
    const hasOrders = bill.orders.length > 0;
    const settled = !hasOrders && bill.invoices.length > 0;
    content = (
      <main className="rm-cust-main rm-cust-main-with-action">
        {!hasOrders && !settled && (
          <EmptyState icon={Receipt} title="Nothing to pay yet" description="Your bill will appear here after you order." action={<Link to={base} className="btn btn-primary">Browse menu</Link>} />
        )}

        {settled && (
          <section className="rm-cust-card text-center py-4">
            <CheckCircle2 size={52} className="text-success mb-2" aria-hidden="true" />
            <h1 className="rm-auth-title">Bill paid. Thank you!</h1>
            <p className="rm-text-muted mb-0">We hope you enjoyed your meal.</p>
          </section>
        )}

        {hasOrders && (
          <>
            <section className="rm-cust-card">
              <h2 className="rm-card-title mb-2">Table {bill.tableNumber} · Your bill</h2>
              <ul className="rm-order-items">
                {bill.orders.flatMap((o) => o.items.map((item) => (
                  <li key={item._id}>
                    <span className="mt-1"><FoodTypeBadge type={item.foodType} /></span>
                    <span className="flex-grow-1 min-w-0">{item.quantity} × {item.name}
                      {(item.variant || item.addOns.length > 0) && (
                        <span className="d-block rm-text-sm rm-text-muted">{[item.variant?.name, ...item.addOns.map((a) => a.name)].filter(Boolean).join(', ')}</span>
                      )}
                    </span>
                    <span className="text-nowrap">{formatINR(item.lineTotal)}</span>
                  </li>
                )))}
              </ul>
            </section>
            <section className="rm-cust-card">
              <PriceBreakdown pricing={bill.pricing} />
              {bill.discount && <p className="rm-text-sm text-success mb-0 mt-1">Includes discount: {bill.discount.name}</p>}
              {bill.paid > 0 && (
                <dl className="rm-bill mt-2">
                  <div><dt>Paid</dt><dd>{formatINR(bill.paid)}</dd></div>
                  <div className="rm-bill-total"><dt>Balance</dt><dd>{formatINR(Math.max(0, bill.balance))}</dd></div>
                </dl>
              )}
            </section>
            {bill.balance > 0 && (
              <section className="rm-cust-card">
                <h2 className="rm-card-title mb-1">How would you like to pay?</h2>
                <p className="rm-text-sm rm-text-muted mb-3">
                  {bill.payment.onlineEnabled
                    ? 'Pay online now with UPI, card or net banking, or ask for the bill and pay our staff.'
                    : 'Ask for the bill and pay our staff by cash or UPI.'}
                </p>
                {bill.billRequest && (
                  <div className="alert alert-success py-2" role="status">
                    <HandCoins size={18} className="flex-shrink-0 mt-1" aria-hidden="true" />
                    <span>
                      Bill requested.{' '}
                      {bill.billRequest.preference === 'table'
                        ? 'A staff member will bring it to your table.'
                        : 'Please pay at the counter when you leave.'}
                    </span>
                  </div>
                )}
                <div className="d-grid gap-2">
                  <LoadingButton
                    className={`btn ${bill.billRequest?.preference === 'table' ? 'btn-success' : 'btn-light'}`}
                    loading={requesting === 'table'}
                    disabled={Boolean(requesting)}
                    onClick={() => requestBill('table')}
                  >
                    <HandCoins size={18} aria-hidden="true" /> Bring the bill to my table
                  </LoadingButton>
                  {bill.payment.payAtCounterEnabled && (
                    <LoadingButton
                      className={`btn ${bill.billRequest?.preference === 'counter' ? 'btn-success' : 'btn-light'}`}
                      loading={requesting === 'counter'}
                      disabled={Boolean(requesting)}
                      onClick={() => requestBill('counter')}
                    >
                      <Store size={18} aria-hidden="true" /> I&apos;ll pay at the counter
                    </LoadingButton>
                  )}
                </div>
              </section>
            )}
          </>
        )}

        {bill.invoices.length > 0 && (
          <section className="rm-cust-card">
            <h2 className="rm-card-title mb-2">Invoices</h2>
            {bill.invoices.map((inv) => (
              <div key={inv._id} className="d-flex align-items-center justify-content-between py-2">
                <span><span className="fw-semibold d-block">{inv.invoiceNumber}</span><span className="rm-text-sm rm-text-muted">{formatINR(inv.grandTotal)}</span></span>
                <LoadingButton className="btn btn-light btn-sm" loading={downloading === inv._id} onClick={() => downloadInvoice(inv)}>
                  <FileDown size={15} aria-hidden="true" /> Download
                </LoadingButton>
              </div>
            ))}
          </section>
        )}

        {hasOrders && bill.balance > 0 && bill.payment.onlineEnabled && (
          <div className="rm-cust-action">
            <LoadingButton className="btn btn-primary btn-lg w-100" loading={paying} loadingText="Opening payment..." onClick={payOnline}>
              <CreditCard size={18} aria-hidden="true" /> Pay {formatINR(bill.balance)} online
            </LoadingButton>
          </div>
        )}
      </main>
    );
  }

  return (
    <>
      <CustomerHeader restaurant={session.restaurant} table={session.table} backTo={base} title="Your Bill" showBill={false} />
      {content}
    </>
  );
}
