import { Link } from 'react-router-dom';
import { ArrowLeft, ReceiptText, Search, ShoppingBag, Wallet } from 'lucide-react';
import { useCustomer } from '../CustomerContext';
import { imageUrl } from '../../../utils/image';

/** Restaurant identity + table, with search / orders / bill / cart shortcuts. */
export default function CustomerHeader({ restaurant, table, backTo, title, onSearch, showOrders = true, showBill = true }) {
  const { qrToken, itemCount } = useCustomer();
  const base = `/m/${qrToken}`;

  return (
    <header className="rm-cust-header">
      {backTo ? (
        <Link to={backTo} className="rm-cust-icon-btn" aria-label="Back">
          <ArrowLeft size={20} />
        </Link>
      ) : restaurant.logoUrl ? (
        <img className="rm-cust-logo" src={imageUrl(restaurant.logoUrl, { width: 80, height: 80 })} alt="" />
      ) : (
        <span className="rm-cust-logo rm-cust-logo-fallback" aria-hidden="true">{restaurant.name.charAt(0)}</span>
      )}

      <div className="min-w-0 flex-grow-1">
        <div className="rm-cust-title text-truncate">{title || restaurant.name}</div>
        <div className="rm-cust-subtitle">Table {table.number}</div>
      </div>

      {onSearch && (
        <button type="button" className="rm-cust-icon-btn" onClick={onSearch} aria-label="Search menu">
          <Search size={20} />
        </button>
      )}
      {showOrders && (
        <Link to={`${base}/orders`} className="rm-cust-icon-btn" aria-label="My orders">
          <ReceiptText size={20} />
        </Link>
      )}
      {showBill && (
        <Link to={`${base}/bill`} className="rm-cust-icon-btn" aria-label="Bill and payment" title="Bill & pay">
          <Wallet size={20} />
        </Link>
      )}
      <Link to={`${base}/cart`} className="rm-cust-icon-btn position-relative" aria-label={`Cart, ${itemCount} items`}>
        <ShoppingBag size={20} />
        {itemCount > 0 && <span className="rm-cust-badge">{itemCount}</span>}
      </Link>
    </header>
  );
}
