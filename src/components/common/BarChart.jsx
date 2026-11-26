import { useEffect, useId, useRef, useState } from 'react';

/**
 * Single-series column chart (SVG, no chart library).
 * Follows the dataviz mark specs: bars ≤ 24px thick with a 4px rounded data-end
 * and a square baseline, ≥ 2px surface gap between bars, hairline solid recessive
 * gridlines, one y-axis, a hover/focus tooltip per bar, and a text summary for
 * screen readers. One series → no legend (the card title names it).
 *
 * @param {{ data: Array<{ label: string, value: number, tooltipLabel?: string }>, formatValue?: (n:number)=>string, height?: number, ariaLabel: string }} props
 */
export default function BarChart({ data, formatValue = (n) => String(n), height = 220, ariaLabel, color = 'var(--rm-chart-bar)' }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(600);
  const [active, setActive] = useState(null);
  const descId = useId();

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const max = Math.max(0, ...data.map((d) => d.value));
  const niceMax = niceCeil(max);
  const ticks = max > 0 ? [0, niceMax / 2, niceMax] : [0];

  const margin = { top: 12, right: 8, bottom: 26, left: 56 };
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;
  const band = data.length ? plotW / data.length : plotW;
  const barW = Math.max(2, Math.min(24, band - 2)); // cap thickness; leftover band is air (≥ 2px gap)
  const y = (v) => margin.top + plotH - (niceMax ? (v / niceMax) * plotH : 0);

  // Show at most ~8 x-axis labels so they never collide.
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(plotW / 64))));

  const barPath = (x, top, w, h) => {
    if (h <= 0) return '';
    const r = Math.min(4, w / 2, h);
    return `M${x},${top + h}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${top + h}Z`;
  };

  const summary = data.map((d) => `${d.tooltipLabel || d.label}: ${formatValue(d.value)}`).join('; ');
  const activeDatum = active !== null ? data[active] : null;

  return (
    <div className="rm-chart" ref={wrapRef}>
      <svg width={width} height={height} role="img" aria-label={ariaLabel} aria-describedby={descId}>
        <desc id={descId}>{summary}</desc>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={margin.left} x2={width - margin.right} y1={y(t)} y2={y(t)} className="rm-chart-grid" />
            <text x={margin.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="rm-chart-axis">
              {formatValue(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = margin.left + i * band + (band - barW) / 2;
          const top = y(d.value);
          const h = margin.top + plotH - top;
          return (
            <g key={d.label}>
              {/* Hit target spans the whole band (bigger than the mark). */}
              <rect
                x={margin.left + i * band}
                y={margin.top}
                width={band}
                height={plotH}
                fill="transparent"
                tabIndex={0}
                role="presentation"
                aria-label={`${d.tooltipLabel || d.label}: ${formatValue(d.value)}`}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="rm-chart-hit"
              />
              <path d={barPath(x, top, barW, h)} fill={color} opacity={active === null || active === i ? 1 : 0.55} pointerEvents="none" />
              {i % labelEvery === 0 && (
                <text x={margin.left + i * band + band / 2} y={height - 8} textAnchor="middle" className="rm-chart-axis">
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {activeDatum && (
        <div
          className="rm-chart-tooltip"
          role="status"
          style={{
            left: Math.min(width - 150, Math.max(0, margin.left + active * band + band / 2 - 70)),
            top: Math.max(0, y(activeDatum.value) - 52),
          }}
        >
          <div className="rm-text-sm rm-text-muted">{activeDatum.tooltipLabel || activeDatum.label}</div>
          <div className="fw-semibold">{formatValue(activeDatum.value)}</div>
        </div>
      )}
    </div>
  );
}

/** Rounds up to a "nice" axis maximum (1, 2, 2.5, 5 × 10^n). */
function niceCeil(value) {
  if (value <= 0) return 0;
  const exp = 10 ** Math.floor(Math.log10(value));
  const n = value / exp;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * exp;
}
