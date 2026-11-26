import { Minus, Plus } from 'lucide-react';

/**
 * − 2 + stepper. With min = 0 (default), decreasing from 1 calls onChange(0)
 * so the caller can remove the item. With min = 1 the minus button stops at 1.
 */
export default function QuantitySelector({ value, onChange, min = 0, max = 50, size = 'md', label = 'Quantity' }) {
  return (
    <div className={`rm-qty rm-qty-${size}`} role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Decrease quantity">
        <Minus size={size === 'sm' ? 14 : 16} />
      </button>
      <span aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity">
        <Plus size={size === 'sm' ? 14 : 16} />
      </button>
    </div>
  );
}
