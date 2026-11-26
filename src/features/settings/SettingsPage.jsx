import { useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import useFetch from '../../hooks/useFetch';
import { restaurantApi } from '../../api/restaurant.api';
import ProfileSettings from './ProfileSettings';
import { InvoiceSettings, NotificationSettings, OrderSettings, PaymentSettings, TaxSettings } from './SectionSettings';

// The Subscription tab (Phase 7) is added with that module.
const TABS = [
  { id: 'profile', label: 'Restaurant Profile' },
  { id: 'tax', label: 'Tax & GST' },
  { id: 'orders', label: 'Order Settings' },
  { id: 'payment', label: 'Payment Settings' },
  { id: 'invoice', label: 'Invoice Settings' },
  { id: 'notifications', label: 'Notification Settings' },
];

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const active = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'profile';
  const { data, setData, loading, error, reload } = useFetch(() => restaurantApi.getCurrent(), []);

  const onSettingsSaved = (settings) => setData((d) => ({ ...d, settings }));
  const onRestaurantSaved = (restaurant) => setData((d) => ({ ...d, restaurant }));

  let content;
  if (loading && !data) content = <div className="card"><div className="card-body"><LoadingSkeleton rows={6} /></div></div>;
  else if (error) content = <div className="card"><div className="card-body"><ErrorState error={error} onRetry={reload} /></div></div>;
  else if (active === 'profile') content = <ProfileSettings restaurant={data.restaurant} onSaved={onRestaurantSaved} />;
  else if (active === 'tax') content = <TaxSettings settings={data.settings} onSaved={onSettingsSaved} />;
  else if (active === 'orders') content = <OrderSettings settings={data.settings} onSaved={onSettingsSaved} />;
  else if (active === 'invoice') content = <InvoiceSettings settings={data.settings} onSaved={onSettingsSaved} />;
  else if (active === 'payment') {
    content = <PaymentSettings settings={data.settings} capabilities={data.capabilities} onSaved={onSettingsSaved} />;
  }
  else content = <NotificationSettings settings={data.settings} onSaved={onSettingsSaved} />;

  return (
    <>
      <PageHeader title="Settings" subtitle="Manage your restaurant profile and how your restaurant operates." />
      <div className="rm-tabs" role="tablist" aria-label="Settings sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            className={`rm-tab${active === tab.id ? ' active' : ''}`}
            onClick={() => setParams({ tab: tab.id }, { replace: true })}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">{content}</div>
    </>
  );
}
