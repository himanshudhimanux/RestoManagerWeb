import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, Download, Printer } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import BarChart from '../../components/common/BarChart';
import FoodTypeBadge from '../../components/common/FoodTypeBadge';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import { reportApi } from '../../api/people.api';
import { formatINR } from '../../utils/money';
import { formatDateTime, toDateInput } from '../../utils/time';
import { downloadCsv, rupeesCell } from '../../utils/csv';
import { METHOD_LABELS } from '../billing/billingUi';

const TABS = [
  { id: 'sales', label: 'Sales' },
  { id: 'orders', label: 'Orders' },
  { id: 'products', label: 'Product Performance' },
  { id: 'payments', label: 'Payments' },
  { id: 'customers', label: 'Customers' },
];

function presetRange(preset, custom) {
  const today = new Date();
  const d = (offset) => { const x = new Date(today); x.setDate(x.getDate() + offset); return toDateInput(x); };
  switch (preset) {
    case 'today': return { from: d(0), to: d(0) };
    case 'yesterday': return { from: d(-1), to: d(-1) };
    case 'week': return { from: d(-6), to: d(0) };
    case 'month': return { from: toDateInput(new Date(today.getFullYear(), today.getMonth(), 1)), to: d(0) };
    default: return { from: custom.from || d(-6), to: custom.to || d(0) };
  }
}

const dayLabel = (period) =>
  period.length === 7
    ? new Date(`${period}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
    : new Date(`${period}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const compactINR = (paise) => {
  const r = paise / 100;
  if (r >= 100000) return `₹${(r / 100000).toFixed(1)}L`;
  if (r >= 1000) return `₹${(r / 1000).toFixed(1)}k`;
  return `₹${Math.round(r)}`;
};

function ReportCard({ title, onExport, children }) {
  return (
    <div className="card rm-table-card mb-4">
      <div className="card-body">
        <div className="d-flex align-items-center justify-content-between px-3 pt-3 pb-2">
          <h2 className="rm-card-title mb-0">{title}</h2>
          {onExport && (
            <button type="button" className="btn btn-light btn-sm no-print" onClick={onExport}>
              <Download size={15} aria-hidden="true" /> CSV
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

function SalesReport({ data, range }) {
  const { totals, series, groupBy } = data;
  if (!totals.bills) return <EmptyState icon={BarChart3} title="No settled bills in this period" description="Sales are counted when a bill is paid and its invoice is issued." />;
  const exportCsv = () =>
    downloadCsv(`sales-${range.from}-to-${range.to}.csv`, [
      { key: 'period', label: groupBy === 'month' ? 'Month' : 'Date' },
      { key: 'bills', label: 'Bills' },
      { key: 'grossSales', label: 'Gross sales (₹)', format: rupeesCell },
      { key: 'discounts', label: 'Discounts (₹)', format: rupeesCell },
      { key: 'serviceCharge', label: 'Service charge (₹)', format: rupeesCell },
      { key: 'tax', label: 'GST (₹)', format: rupeesCell },
      { key: 'netSales', label: 'Net sales (₹)', format: rupeesCell },
    ], series);
  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3"><StatCard label="Net sales" value={formatINR(totals.netSales)} hint="Incl. GST & service charge" /></div>
        <div className="col-6 col-xl-3"><StatCard label="Bills" value={totals.bills} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Average bill" value={formatINR(totals.averageBill)} /></div>
        <div className="col-6 col-xl-3"><StatCard label="GST collected" value={formatINR(totals.tax)} hint={totals.discounts ? `Discounts given: ${formatINR(totals.discounts)}` : null} /></div>
      </div>
      <ReportCard title={`Net sales by ${groupBy === 'month' ? 'month' : 'day'}`}>
        <div className="px-3 pb-3">
          <BarChart ariaLabel="Net sales" formatValue={compactINR} data={series.map((r) => ({ label: dayLabel(r.period), value: r.netSales, tooltipLabel: `${dayLabel(r.period)} · ${r.bills} bills` }))} />
        </div>
      </ReportCard>
      <ReportCard title="Breakdown" onExport={exportCsv}>
        <div className="table-responsive">
          <table className="table rm-table">
            <thead><tr><th>{groupBy === 'month' ? 'Month' : 'Date'}</th><th>Bills</th><th>Gross</th><th>Discounts</th><th>Service charge</th><th>GST</th><th>Net sales</th></tr></thead>
            <tbody>
              {series.map((r) => (
                <tr key={r.period}>
                  <td>{dayLabel(r.period)}</td><td>{r.bills}</td><td>{formatINR(r.grossSales)}</td><td>{formatINR(r.discounts)}</td>
                  <td>{formatINR(r.serviceCharge)}</td><td>{formatINR(r.tax)}</td><td className="fw-semibold">{formatINR(r.netSales)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="fw-semibold">
                <td>Total</td><td>{totals.bills}</td><td>{formatINR(totals.grossSales)}</td><td>{formatINR(totals.discounts)}</td>
                <td>{formatINR(totals.serviceCharge)}</td><td>{formatINR(totals.tax)}</td><td>{formatINR(totals.netSales)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </ReportCard>
    </>
  );
}

function OrdersReport({ data, range }) {
  const { totals, statusCounts, byDay, byHour } = data;
  if (!totals.orders) return <EmptyState icon={BarChart3} title="No orders in this period" />;
  const exportCsv = () =>
    downloadCsv(`orders-${range.from}-to-${range.to}.csv`, [
      { key: 'period', label: 'Date' },
      { key: 'orders', label: 'Orders (excl. cancelled)' },
      { key: 'value', label: 'Order value (₹)', format: rupeesCell },
    ], byDay);
  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3"><StatCard label="Orders" value={totals.orders} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Served / completed" value={totals.completedOrServed} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Cancelled" value={totals.cancelled} hint={`${totals.cancellationRate}% of orders`} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Items per order" value={totals.averageItemsPerOrder} /></div>
      </div>
      <div className="row g-4">
        <div className="col-12 col-xl-7">
          <ReportCard title="Busiest hours">
            <div className="px-3 pb-3">
              <BarChart ariaLabel="Orders by hour of day" data={byHour.map((h) => ({ label: `${h.hour}`, value: h.orders, tooltipLabel: `${String(h.hour).padStart(2, '0')}:00–${String(h.hour).padStart(2, '0')}:59` }))} />
            </div>
          </ReportCard>
        </div>
        <div className="col-12 col-xl-5">
          <ReportCard title="By status">
            <ul className="list-unstyled px-3 pb-3 mb-0">
              {Object.entries(statusCounts).map(([status, count]) => (
                <li key={status} className="d-flex justify-content-between py-1 border-bottom"><span className="text-capitalize">{status}</span><span className="fw-semibold">{count}</span></li>
              ))}
            </ul>
          </ReportCard>
        </div>
      </div>
      <ReportCard title="Orders by day" onExport={exportCsv}>
        <div className="table-responsive">
          <table className="table rm-table">
            <thead><tr><th>Date</th><th>Orders</th><th>Order value</th></tr></thead>
            <tbody>{byDay.map((r) => <tr key={r.period}><td>{dayLabel(r.period)}</td><td>{r.orders}</td><td>{formatINR(r.value)}</td></tr>)}</tbody>
          </table>
        </div>
      </ReportCard>
    </>
  );
}

function ProductsReport({ data, range }) {
  const { totals, products, categories } = data;
  if (!products.length) return <EmptyState icon={BarChart3} title="Nothing sold in this period" />;
  const exportCsv = () =>
    downloadCsv(`products-${range.from}-to-${range.to}.csv`, [
      { key: 'name', label: 'Product' },
      { key: 'category', label: 'Category', format: (v) => v || '' },
      { key: 'quantity', label: 'Quantity sold' },
      { key: 'revenue', label: 'Revenue (₹, before tax/discount)', format: rupeesCell },
      { key: 'share', label: 'Share of revenue (%)' },
    ], products);
  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-4"><StatCard label="Items sold" value={totals.itemsSold} /></div>
        <div className="col-6 col-xl-4"><StatCard label="Item revenue" value={formatINR(totals.revenue)} hint="Before discounts and tax" /></div>
        <div className="col-12 col-xl-4"><StatCard label="Products sold" value={totals.distinctProducts} /></div>
      </div>
      <ReportCard title="Best-selling products" onExport={exportCsv}>
        <div className="table-responsive">
          <table className="table rm-table">
            <thead><tr><th>#</th><th>Product</th><th>Category</th><th>Quantity</th><th>Revenue</th><th>Share</th></tr></thead>
            <tbody>
              {products.map((p, i) => (
                <tr key={p.productId}>
                  <td className="rm-text-muted">{i + 1}</td>
                  <td><span className="d-inline-flex align-items-center gap-2"><FoodTypeBadge type={p.foodType} /> {p.name}</span></td>
                  <td>{p.category || <span className="rm-text-muted">—</span>}</td>
                  <td className="fw-semibold">{p.quantity}</td>
                  <td>{formatINR(p.revenue)}</td>
                  <td>{p.share}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ReportCard>
      <ReportCard title="By category">
        <div className="table-responsive">
          <table className="table rm-table">
            <thead><tr><th>Category</th><th>Quantity</th><th>Revenue</th></tr></thead>
            <tbody>{categories.map((c) => <tr key={c.category}><td>{c.category}</td><td>{c.quantity}</td><td>{formatINR(c.revenue)}</td></tr>)}</tbody>
          </table>
        </div>
      </ReportCard>
    </>
  );
}

function PaymentsReport({ data, range }) {
  const { totals, methods, byDay } = data;
  if (!totals.payments) return <EmptyState icon={BarChart3} title="No payments in this period" />;
  const exportCsv = () =>
    downloadCsv(`payments-${range.from}-to-${range.to}.csv`, [
      { key: 'method', label: 'Method', format: (v) => METHOD_LABELS[v] },
      { key: 'count', label: 'Payments' },
      { key: 'amount', label: 'Collected (₹)', format: rupeesCell },
      { key: 'refunded', label: 'Refunded (₹)', format: rupeesCell },
      { key: 'net', label: 'Net (₹)', format: rupeesCell },
    ], methods);
  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3"><StatCard label="Net collected" value={formatINR(totals.net)} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Payments" value={totals.payments} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Collected" value={formatINR(totals.collected)} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Refunded" value={formatINR(totals.refunded)} /></div>
      </div>
      <ReportCard title="Net collections by day">
        <div className="px-3 pb-3">
          <BarChart ariaLabel="Net collections" formatValue={compactINR} data={byDay.map((r) => ({ label: dayLabel(r.period), value: r.net }))} />
        </div>
      </ReportCard>
      <ReportCard title="By payment method" onExport={exportCsv}>
        <div className="table-responsive">
          <table className="table rm-table">
            <thead><tr><th>Method</th><th>Payments</th><th>Collected</th><th>Refunded</th><th>Net</th></tr></thead>
            <tbody>{methods.map((m) => <tr key={m.method}><td>{METHOD_LABELS[m.method]}</td><td>{m.count}</td><td>{formatINR(m.amount)}</td><td>{formatINR(m.refunded)}</td><td className="fw-semibold">{formatINR(m.net)}</td></tr>)}</tbody>
          </table>
        </div>
      </ReportCard>
    </>
  );
}

function CustomersReport({ data, range }) {
  const { totals, topCustomers } = data;
  const exportCsv = () =>
    downloadCsv(`customers-${range.from}-to-${range.to}.csv`, [
      { key: 'name', label: 'Customer' },
      { key: 'mobile', label: 'Mobile' },
      { key: 'totalOrders', label: 'Total orders' },
      { key: 'visitCount', label: 'Visits' },
      { key: 'totalSpent', label: 'Total spent (₹)', format: rupeesCell },
      { key: 'lastVisitAt', label: 'Last visit', format: (v) => formatDateTime(v) },
    ], topCustomers);
  return (
    <>
      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-4"><StatCard label="Active customers" value={totals.activeCustomers} /></div>
        <div className="col-6 col-sm-4"><StatCard label="New customers" value={totals.newCustomers} /></div>
        <div className="col-6 col-sm-4"><StatCard label="Returning customers" value={totals.returningCustomers} /></div>
      </div>
      {topCustomers.length ? (
        <ReportCard title="Top customers (all-time spend, active in period)" onExport={exportCsv}>
          <div className="table-responsive">
            <table className="table rm-table">
              <thead><tr><th>Customer</th><th>Mobile</th><th>Orders</th><th>Visits</th><th>Total spent</th><th>Last visit</th></tr></thead>
              <tbody>
                {topCustomers.map((c) => (
                  <tr key={c._id}><td className="rm-cell-title">{c.name}</td><td>{c.mobile}</td><td>{c.totalOrders}</td><td>{c.visitCount}</td><td className="fw-semibold">{formatINR(c.totalSpent)}</td><td className="rm-text-sm">{formatDateTime(c.lastVisitAt)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </ReportCard>
      ) : <EmptyState icon={BarChart3} title="No customer visits in this period" />}
    </>
  );
}

const REPORTS = { sales: SalesReport, orders: OrdersReport, products: ProductsReport, payments: PaymentsReport, customers: CustomersReport };

export default function ReportsPage() {
  const { restaurant } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'sales';
  const [preset, setPreset] = useState('week');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [groupBy, setGroupBy] = useState('day');
  const range = presetRange(preset, custom);

  // Tag each response with its tab: while a new tab loads, the previous tab's data must not be rendered.
  const { data, loading, error, reload } = useFetch(
    () => reportApi.get(tab, { ...range, groupBy: tab === 'sales' ? groupBy : undefined }).then((d) => ({ ...d, tab })),
    [tab, range.from, range.to, groupBy],
  );
  const current = data?.tab === tab ? data : null;
  const Report = REPORTS[tab];
  const periodText = range.from === range.to ? dayLabel(range.from) : `${dayLabel(range.from)} – ${dayLabel(range.to)}`;

  return (
    <>
      <div className="print-only rm-print-header">
        <strong>{restaurant?.name}</strong> · {TABS.find((t) => t.id === tab).label} report · {periodText}
      </div>
      <PageHeader
        title="Reports"
        subtitle="Only figures recorded in the system are shown."
        actions={<button type="button" className="btn btn-light no-print" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print / PDF</button>}
      />

      <div className="rm-tabs no-print" role="tablist" aria-label="Report type">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`rm-tab${tab === t.id ? ' active' : ''}`} onClick={() => setParams({ tab: t.id }, { replace: true })}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="rm-toolbar no-print">
        <select className="form-select" value={preset} onChange={(e) => setPreset(e.target.value)} aria-label="Period">
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="week">This week (last 7 days)</option>
          <option value="month">This month</option>
          <option value="custom">Custom range</option>
        </select>
        {preset === 'custom' && (
          <>
            <input type="date" className="form-control" style={{ width: 'auto' }} value={custom.from} max={custom.to || undefined} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} aria-label="From date" />
            <input type="date" className="form-control" style={{ width: 'auto' }} value={custom.to} min={custom.from || undefined} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} aria-label="To date" />
          </>
        )}
        {tab === 'sales' && (
          <div className="rm-segmented" role="group" aria-label="Group by">
            <button type="button" className={groupBy === 'day' ? 'active' : ''} onClick={() => setGroupBy('day')}>Daily</button>
            <button type="button" className={groupBy === 'month' ? 'active' : ''} onClick={() => setGroupBy('month')}>Monthly</button>
          </div>
        )}
        <span className="rm-text-muted rm-text-sm ms-sm-auto">{periodText}</span>
      </div>

      {error ? (
        <div className="card"><div className="card-body"><ErrorState error={error} onRetry={reload} /></div></div>
      ) : !current ? (
        <LoadingSkeleton rows={5} height={80} />
      ) : (
        <div className={loading ? 'opacity-50' : ''} aria-busy={loading}>
          <Report data={current} range={range} />
        </div>
      )}
    </>
  );
}
