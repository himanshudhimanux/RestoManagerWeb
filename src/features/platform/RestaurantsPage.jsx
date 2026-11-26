import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import useFetch from '../../hooks/useFetch';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { SUBSCRIPTION_META, platformApi } from '../../api/platform.api';
import { formatDateTime } from '../../utils/time';

export default function RestaurantsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [subscriptionStatus, setSubscriptionStatus] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebouncedValue(search.trim(), 350);
  useEffect(() => setPage(1), [debounced, status, subscriptionStatus]);

  const { data, loading, error, reload } = useFetch(
    () => platformApi.restaurants({ search: debounced || undefined, status: status || undefined, subscriptionStatus: subscriptionStatus || undefined, page, limit: 25 }),
    [debounced, status, subscriptionStatus, page],
  );

  let body;
  if (loading && !data) body = <div className="p-3"><LoadingSkeleton rows={5} /></div>;
  else if (error) body = <ErrorState error={error} onRetry={reload} />;
  else if (!data.restaurants.length) body = <EmptyState icon={Store} title="No restaurants found" description="Try a different search or filter." />;
  else {
    body = (
      <>
        <div className="table-responsive">
          <table className="table rm-table">
            <thead><tr><th>Restaurant</th><th>Owner</th><th>Contact</th><th>Plan</th><th>Subscription</th><th>Registered</th><th className="text-end">Actions</th></tr></thead>
            <tbody>
              {data.restaurants.map((r) => {
                const sub = r.subscription && SUBSCRIPTION_META[r.subscription.status];
                return (
                  <tr key={r._id}>
                    <td>
                      <Link to={`/platform/restaurants/${r._id}`} className="rm-cell-title">{r.name}</Link>
                      {r.status !== 'active' && <div><StatusBadge status="inactive" label="Suspended" tone="danger" /></div>}
                    </td>
                    <td>{r.owner?.name || '—'}<div className="rm-text-sm rm-text-muted text-break">{r.owner?.email}</div></td>
                    <td>{r.owner?.mobile || r.phone || '—'}</td>
                    <td>{r.subscription?.planName || '—'}</td>
                    <td>{sub ? <StatusBadge status={r.subscription.status} label={sub.label} tone={sub.tone} /> : '—'}</td>
                    <td className="rm-text-sm text-nowrap">{formatDateTime(r.createdAt)}</td>
                    <td className="text-end"><Link to={`/platform/restaurants/${r._id}`} className="btn btn-light btn-sm">View</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-3 pb-3"><Pagination meta={data.meta} onChange={setPage} /></div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Restaurants" subtitle="Every restaurant on the platform." />
      <div className="rm-toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Restaurant name or owner email" label="Search restaurants" />
        <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Account status">
          <option value="">All accounts</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="inactive">Inactive</option>
        </select>
        <select className="form-select" value={subscriptionStatus} onChange={(e) => setSubscriptionStatus(e.target.value)} aria-label="Subscription status">
          <option value="">Any subscription</option>
          {Object.entries(SUBSCRIPTION_META).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
        </select>
      </div>
      <div className="card rm-table-card"><div className="card-body">{body}</div></div>
    </>
  );
}
