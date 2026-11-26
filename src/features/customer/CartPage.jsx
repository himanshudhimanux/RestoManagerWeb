import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ShoppingBag, Store, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import CustomerHeader from './components/CustomerHeader';
import PriceBreakdown from '../../components/common/PriceBreakdown';
import { useCustomer } from './CustomerContext';
import FoodTypeBadge from '../../components/common/FoodTypeBadge';
import QuantitySelector from '../../components/common/QuantitySelector';
import EmptyState from '../../components/common/EmptyState';
import LoadingButton from '../../components/common/LoadingButton';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { customerApi } from '../../api/customer.api';
import { formatINR } from '../../utils/money';
import { imageUrl } from '../../utils/image';
import { getErrorMessage } from '../../utils/apiError';
import uuid from '../../utils/uuid';

const toPayloadItems = (cart) =>
  cart.map((l) => ({
    productId: l.productId,
    variantId: l.variant?._id || null,
    addOnIds: l.addOns.map((a) => a._id),
    quantity: l.quantity,
    instructions: l.instructions || '',
  }));

/** Maps API errors like { field: "items.2" } to cart line keys. */
function itemErrors(err, cart) {
  const list = err?.response?.data?.errors || [];
  const map = {};
  for (const { field, message } of list) {
    const match = /^items\.(\d+)/.exec(field || '');
    if (match && cart[Number(match[1])]) map[cart[Number(match[1])].key] = message;
  }
  return map;
}

function CartLine({ line, error, onQuantity, onNote }) {
  const [editingNote, setEditingNote] = useState(false);
  const [note, setNote] = useState(line.instructions || '');
  const details = [line.variant?.name, ...line.addOns.map((a) => a.name)].filter(Boolean).join(', ');

  const saveNote = () => {
    onNote(note.trim());
    setEditingNote(false);
  };

  return (
    <li className={`rm-cart-line${error ? ' has-error' : ''}`}>
      {line.imageUrl ? (
        <img className="rm-cart-thumb" src={imageUrl(line.imageUrl, { width: 112, height: 112 })} alt="" loading="lazy" />
      ) : (
        <span className="rm-cart-thumb" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-grow-1">
        <div className="d-flex align-items-start gap-2">
          <span className="mt-1"><FoodTypeBadge type={line.foodType} /></span>
          <div className="min-w-0">
            <div className="fw-semibold text-break">{line.name}</div>
            {details && <div className="rm-text-sm rm-text-muted">{details}</div>}
          </div>
        </div>

        {editingNote ? (
          <div className="d-flex gap-2 mt-2">
            <input
              className="form-control form-control-sm"
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Less spicy"
              aria-label={`Instructions for ${line.name}`}
              autoFocus
            />
            <button type="button" className="btn btn-light btn-sm" onClick={saveNote}>Save</button>
          </div>
        ) : (
          <button type="button" className="rm-link-btn mt-1" onClick={() => setEditingNote(true)}>
            {line.instructions ? `Note: ${line.instructions}` : '+ Add note'}
          </button>
        )}

        {error && (
          <div className="rm-text-sm text-danger d-flex align-items-center gap-1 mt-1" role="alert">
            <AlertCircle size={14} aria-hidden="true" /> {error}
          </div>
        )}

        <div className="d-flex align-items-center justify-content-between mt-2">
          <QuantitySelector value={line.quantity} onChange={onQuantity} size="sm" label={`${line.name} quantity`} />
          <span className="fw-semibold">{formatINR(line.unitPrice * line.quantity)}</span>
        </div>
      </div>
      {error && (
        <button type="button" className="rm-cust-icon-btn text-danger align-self-start" onClick={() => onQuantity(0)} aria-label={`Remove ${line.name}`}>
          <Trash2 size={18} />
        </button>
      )}
    </li>
  );
}

export default function CartPage() {
  const { qrToken, session, cart, setQuantity, updateLine, clearCart, orderNote, setOrderNote } = useCustomer();
  const navigate = useNavigate();
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [placing, setPlacing] = useState(false);

  const payloadItems = useMemo(() => toPayloadItems(cart), [cart]);
  const cartSignature = JSON.stringify(payloadItems);
  const debouncedSignature = useDebouncedValue(cartSignature, 400);

  // One idempotency key per cart content: retries of the same cart can never create two orders.
  const requestId = useRef({ signature: null, id: null });
  if (requestId.current.signature !== cartSignature) requestId.current = { signature: cartSignature, id: uuid() };

  // Server-side price quote whenever the cart settles.
  useEffect(() => {
    if (!cart.length) {
      setQuote(null);
      return undefined;
    }
    let cancelled = false;
    setQuoteLoading(true);
    customerApi
      .quote(JSON.parse(debouncedSignature))
      .then((data) => {
        if (cancelled) return;
        setQuote(data);
        setErrors({});
      })
      .catch((err) => {
        if (cancelled) return;
        setQuote(null);
        const mapped = itemErrors(err, cart);
        setErrors(mapped);
        if (!Object.keys(mapped).length) toast.error(getErrorMessage(err), { id: 'quote-error' });
      })
      .finally(() => !cancelled && setQuoteLoading(false));
    return () => {
      cancelled = true;
    };
  }, [debouncedSignature]); // eslint-disable-line react-hooks/exhaustive-deps

  const placeOrder = async () => {
    if (placing) return;
    setPlacing(true);
    try {
      const order = await customerApi.placeOrder({
        clientRequestId: requestId.current.id,
        items: payloadItems,
        instructions: orderNote.trim(),
      });
      clearCart();
      navigate(`/m/${qrToken}/orders/${order._id}`, { replace: true, state: { justPlaced: true } });
    } catch (err) {
      const mapped = itemErrors(err, cart);
      setErrors(mapped);
      toast.error(getErrorMessage(err));
      setPlacing(false);
    }
  };

  const base = `/m/${qrToken}`;
  const hasErrors = Object.keys(errors).length > 0;
  const upToDate = debouncedSignature === cartSignature && !quoteLoading;

  return (
    <>
      <CustomerHeader restaurant={session.restaurant} table={session.table} backTo={base} title="Your Cart" />

      {!cart.length ? (
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Browse the menu and add something delicious."
          action={<Link to={base} className="btn btn-primary">Browse menu</Link>}
        />
      ) : (
        <main className="rm-cust-main rm-cust-main-with-action">
          <section className="rm-cust-card">
            <ul className="rm-cart-list">
              {cart.map((line) => (
                <CartLine
                  key={line.key}
                  line={line}
                  error={errors[line.key]}
                  onQuantity={(q) => setQuantity(line.key, q)}
                  onNote={(instructions) => updateLine(line.key, { instructions })}
                />
              ))}
            </ul>
            <Link to={base} className="rm-link-btn d-inline-block mt-2">+ Add more items</Link>
          </section>

          <section className="rm-cust-card">
            <label className="form-label" htmlFor="order-note">Instructions for the kitchen <span className="rm-text-muted fw-normal">(optional)</span></label>
            <textarea
              id="order-note"
              className="form-control"
              rows={2}
              maxLength={300}
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="e.g. Please serve the starters first"
            />
          </section>

          <section className="rm-cust-card">
            <h2 className="rm-card-title mb-3">Bill summary</h2>
            {quote ? (
              <div className={quoteLoading ? 'opacity-50' : ''} aria-busy={quoteLoading}>
                <PriceBreakdown pricing={quote.pricing} />
              </div>
            ) : hasErrors ? (
              <p className="text-danger mb-0">Please remove or update the highlighted items.</p>
            ) : (
              <div className="placeholder-glow"><span className="placeholder rm-skeleton w-100" style={{ height: 96 }} /></div>
            )}
          </section>

          <section className="rm-cust-card d-flex align-items-center gap-3">
            <span className="rm-pay-icon" aria-hidden="true"><Store size={20} /></span>
            <div>
              <div className="fw-semibold">Pay at the counter</div>
              <div className="rm-text-sm rm-text-muted">Pay by cash or UPI when you&apos;re done.</div>
            </div>
          </section>

          <div className="rm-cust-action">
            <LoadingButton
              className="btn btn-primary btn-lg w-100 justify-content-between"
              loading={placing}
              loadingText="Placing order..."
              onClick={placeOrder}
              disabled={!quote || hasErrors || !upToDate}
            >
              <span>Place Order</span>
              {quote && <span>{formatINR(quote.pricing.grandTotal)}</span>}
            </LoadingButton>
          </div>
        </main>
      )}
    </>
  );
}
