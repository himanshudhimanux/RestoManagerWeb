import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Repeat, Users } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import useFetch from '../../hooks/useFetch';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { customerApi } from '../../api/people.api';
import { formatINR } from '../../utils/money';
import { formatDateTime, timeAgo } from '../../utils/time';

export default function CustomersPage() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('recent');
  const [page, setPage] = useState(1);
  const debounced = useDebouncedValue(search.trim(), 350);
  useEffect(() => setPage(1), [debounced, sort]);

  const summary = useFetch(() => customerApi.summary(), []);
  const { data, loading, error, reload } = useFetch(
    () => customerApi.list({ search: debounced || undefined, sort, page, limit: 25 }),
    [debounced, sort, page],
  );
  const s = summary.data;

  let body;
  if (loading && !data) body = <div className="p-3"><LoadingSkeleton rows={5} /></div>;
  else if (error) body = <ErrorState error={error} onRetry={reload} />;
  else if (!data.customers.length) {
    body = debounced ? (
      <EmptyState icon={Users} title="No customers found" description="Try a different name or number." />
    ) : (
      <EmptyState icon={Users} title="No customers yet" description="Guests appear here after they scan a table QR code and enter their details." />
    );
  } else {
    body = (
      <>
        <div className="table-responsive">
          <table className="table rm-table">
            <thead><tr><th>Customer</th><th>Mobile</th><th>Total orders</th><th>Total spent</th><th>Visits</th><th>Last visit</th></tr></thead>
            <tbody>
              {data.customers.map((c) => (
                <tr key={c._id}>
                  <td><Link to={`/admin/customers/${c._id}`} className="rm-cell-title">{c.name}</Link></td>
                  <td>{c.mobile}</td>
                  <td>{c.totalOrders}</td>
                  <td className="fw-semibold">{formatINR(c.totalSpent)}</td>
                  <td>{c.visitCount}{c.visitCount > 1 && <span className="rm-badge rm-badge-primary ms-2">Returning</span>}</td>
                  <td className="rm-text-sm" title={formatDateTime(c.lastVisitAt)}>{timeAgo(c.lastVisitAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-3 pb-3"><Pagination meta={data.meta} onChange={setPage} /></div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Customers" subtitle="Everyone who has ordered from your tables." />
      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-4"><StatCard label="Total Customers" value={s?.total} icon={Users} loading={!s} /></div>
        <div className="col-6 col-sm-4"><StatCard label="Returning Customers" value={s?.returning} icon={Repeat} loading={!s} hint="Visited more than once" /></div>
        <div className="col-6 col-sm-4"><StatCard label="Today's Customers" value={s?.today} icon={CalendarCheck} loading={!s} /></div>
      </div>
      <div className="rm-toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Name or mobile number" label="Search customers" />
        <select className="form-select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort customers">
          <option value="recent">Most recent visit</option>
          <option value="spent">Highest spend</option>
          <option value="orders">Most orders</option>
          <option value="name">Name (A–Z)</option>
        </select>
      </div>
      <div className="card rm-table-card"><div className="card-body">{body}</div></div>
    </>
  );
}
