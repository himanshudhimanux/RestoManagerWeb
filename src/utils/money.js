// All amounts from the API are integer paise (₹1 = 100 paise).

const formatters = {
  whole: new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }),
  exact: new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }),
};

/** 24000 -> "₹240", 24050 -> "₹240.50" */
export function formatINR(paise) {
  if (paise === null || paise === undefined || Number.isNaN(paise)) return '—';
  return (paise % 100 === 0 ? formatters.whole : formatters.exact).format(paise / 100);
}

/** Rupee input string -> integer paise, or null if invalid. "240.5" -> 24050 */
export function rupeesToPaise(value) {
  const text = String(value ?? '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  return Math.round(Number(text) * 100);
}

/** Integer paise -> rupee string for inputs. 24050 -> "240.5" */
export function paiseToRupees(paise) {
  if (paise === null || paise === undefined) return '';
  return String(paise / 100);
}

/** Display price for a product: lowest variant price when variants exist. */
export function productDisplayPrice(product) {
  if (product.variants?.length) {
    const min = Math.min(...product.variants.map((v) => v.price));
    return `from ${formatINR(min)}`;
  }
  return formatINR(product.basePrice);
}
