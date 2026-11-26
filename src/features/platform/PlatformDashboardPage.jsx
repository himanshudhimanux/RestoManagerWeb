import { Link } from 'react-router-dom';
import { AlertTriangle, BadgeIndianRupee, Clock, Store, TrendingUp, UserPlus } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import BarChart from '../../components/common/BarChart';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import useFetch from '../../hooks/useFetch';
import { platformApi } from '../../api/platform.api';
import { formatINR } from '../../utils/money';
import { timeAgo } from '../../utils/time';

export default function PlatformDashboardPage() {
  const { data, loading, error, reload } = useFetch(() => platformApi.dashboard(), []);
  const header = <PageHeader title="Platform Dashboard" subtitle="Restaurants, subscriptions and revenue across RestoManager." />;
  if (loading && !data) return <>{header}<LoadingSkeleton rows={4} height={100} /></>;
  if (error) return <>{header}<div className="card"><div className="card-body"><ErrorState error={error} onRetry={reload} /></div></div></>;

  const r = data.restaurants;
  return (
    <>
      {header}
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-2"><StatCard label="Total Restaurants" value={r.total} icon={Store} /></div>
        <div className="col-6 col-xl-2"><StatCard label="Active Restaurants" value={r.active} icon={TrendingUp} hint={r.suspended ? `${r.suspended} suspended` : null} /></div>
        <div className="col-6 col-xl-2"><StatCard label="Trial Restaurants" value={r.trial} icon={Clock} /></div>
        <div className="col-6 col-xl-2"><StatCard label="Expired Subscriptions" value={r.expired} icon={AlertTriangle} hint={r.pastDue ? `${r.pastDue} payment due` : null} /></div>
        <div className="col-6 col-xl-2"><StatCard label="Monthly Recurring Revenue" value={formatINR(data.mrr)} icon={BadgeIndianRupee} hint={`${data.payingRestaurants} paying`} /></div>
        <div className="col-6 col-xl-2"><StatCard label="New Registrations" value={data.newRegistrations} icon={UserPlus} hint="Last 30 days" /></div>
      </div>
      <div className="row g-4">
        <div className="col-12 col-xl-8">
          <div className="card h-100">
            <div className="card-body">
              <h2 className="rm-card-title mb-3">Registrations · last 30 days</h2>
              <BarChart
                ariaLabel="New restaurant registrations per day"
                data={data.registrationsLast30Days.map((d) => ({
                  label: new Date(`${d.period}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
                  value: d.count,
                }))}
              />
            </div>
          </div>
        </div>
        <div className="col-12 col-xl-4">
          <div className="card h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h2 className="rm-card-title mb-0">Newest restaurants</h2>
                <Link to="/platform/restaurants" className="rm-text-sm">View all</Link>
              </div>
              {data.recentRestaurants.length ? (
                <ul className="list-unstyled mb-0">
                  {data.recentRestaurants.map((rest) => (
                    <li key={rest._id} className="d-flex align-items-center justify-content-between gap-2 py-2 border-bottom">
                      <Link to={`/platform/restaurants/${rest._id}`} className="fw-semibold text-truncate">{rest.name}</Link>
                      <span className="d-flex align-items-center gap-2">
                        {rest.status !== 'active' && <StatusBadge status="inactive" label="Suspended" tone="danger" />}
                        <span className="rm-text-sm rm-text-muted text-nowrap">{timeAgo(rest.createdAt)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="rm-text-muted mb-0">No restaurants yet.</p>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
