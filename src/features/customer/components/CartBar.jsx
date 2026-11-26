import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useCustomer } from '../CustomerContext';
import { formatINR } from '../../../utils/money';

/** Sticky bottom summary: "3 Items | ₹450"  [View Cart]. Hidden when the cart is empty. */
export default function CartBar() {
  const { qrToken, itemCount, itemsTotal } = useCustomer();
  if (!itemCount) return null;

  return (
    <div className="rm-cart-bar-wrap">
      <Link to={`/m/${qrToken}/cart`} className="rm-cart-bar">
        <span className="d-flex align-items-center gap-2">
          <ShoppingBag size={18} aria-hidden="true" />
          <span>
            {itemCount} Item{itemCount === 1 ? '' : 's'} | {formatINR(itemsTotal)}
          </span>
        </span>
        <span className="fw-semibold">View Cart</span>
      </Link>
    </div>
  );
}
