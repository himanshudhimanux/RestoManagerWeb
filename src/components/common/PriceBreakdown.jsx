import { formatINR } from '../../utils/money';

/** Bill summary from a server pricing snapshot (quote or placed order). */
export default function PriceBreakdown({ pricing }) {
  if (!pricing) return null;
  const servicePercent = pricing.serviceChargeRateBasisPoints / 100;

  return (
    <dl className="rm-bill">
      <div><dt>Subtotal</dt><dd>{formatINR(pricing.subtotal)}</dd></div>
      {pricing.discount > 0 && (
        <div className="text-success"><dt>Discount</dt><dd>−{formatINR(pricing.discount)}</dd></div>
      )}
      {pricing.serviceCharge > 0 && (
        <div><dt>Service charge ({servicePercent}%)</dt><dd>{formatINR(pricing.serviceCharge)}</dd></div>
      )}
      {pricing.taxBreakup.map((t) => (
        <div key={t.rate} className="rm-bill-tax">
          <dt>
            CGST {t.rate / 2}% + SGST {t.rate / 2}%
            {pricing.pricesIncludeGst && <span className="rm-text-muted"> (included)</span>}
          </dt>
          <dd>{formatINR(t.totalTax)}</dd>
        </div>
      ))}
      {pricing.roundOff !== 0 && (
        <div><dt>Round off</dt><dd>{pricing.roundOff > 0 ? '' : '−'}{formatINR(Math.abs(pricing.roundOff))}</dd></div>
      )}
      <div className="rm-bill-total"><dt>Grand total</dt><dd>{formatINR(pricing.grandTotal)}</dd></div>
    </dl>
  );
}
