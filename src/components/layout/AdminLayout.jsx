import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import useAuth from '../../hooks/useAuth';
import AppSidebar from './AppSidebar';
import AppHeader from './AppHeader';
import { PLATFORM_NAV, breadcrumbFor, platformBreadcrumb } from './navConfig';
import SubscriptionBanner from './SubscriptionBanner';
import { RealtimeProvider } from '../../realtime/RealtimeProvider';

const DESKTOP_QUERY = '(min-width: 992px)';
const COLLAPSE_KEY = 'rm.sidebarCollapsed';

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Shared app shell. variant="platform" is the separate Super Admin layout (DESIGN.md §17). */
export default function AdminLayout({ variant = 'restaurant' }) {
  const isPlatform = variant === 'platform';
  const { user, restaurant, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => setMobileOpen(false), [pathname]);

  // Close the mobile drawer with Escape.
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setMobileOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const toggleSidebar = () => {
    if (window.matchMedia(DESKTOP_QUERY).matches) {
      setCollapsed((value) => {
        try {
          localStorage.setItem(COLLAPSE_KEY, value ? '0' : '1');
        } catch {
          // Storage unavailable (private mode): preference just isn't remembered.
        }
        return !value;
      });
    } else {
      setMobileOpen((value) => !value);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success('You have been logged out.');
    navigate('/login', { replace: true });
  };

  const shellClass = ['rm-shell', collapsed && 'is-collapsed', mobileOpen && 'is-mobile-open'].filter(Boolean).join(' ');

  const shell = (
    <div className={shellClass}>
      <AppSidebar
        role={user.role}
        items={isPlatform ? PLATFORM_NAV : undefined}
        restaurantName={isPlatform ? 'Platform administration' : restaurant?.name}
        onNavigate={() => setMobileOpen(false)}
        onLogout={handleLogout}
      />
      <div className="rm-sidebar-backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />

      <div className="rm-main">
        <AppHeader
          user={user}
          restaurantName={isPlatform ? null : restaurant?.name}
          breadcrumb={isPlatform ? platformBreadcrumb(pathname) : breadcrumbFor(pathname)}
          onToggleSidebar={toggleSidebar}
          onLogout={handleLogout}
          showNotifications={!isPlatform}
          accountPath={isPlatform ? '/platform/account/password' : '/admin/account/password'}
        />
        <main className="rm-content" id="main-content">
          {!isPlatform && <SubscriptionBanner />}
          <Outlet />
        </main>
      </div>
    </div>
  );

  // Platform admins have no restaurant room, so no real-time connection there.
  return isPlatform ? shell : <RealtimeProvider>{shell}</RealtimeProvider>;
}
