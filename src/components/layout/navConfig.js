import {
  BarChart3,
  ChefHat,
  ClipboardList,
  CreditCard,
  Crown,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  QrCode,
  Store,
  Settings,
  UserCog,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { ROLES } from '../../utils/roles';

const { OWNER, MANAGER, CASHIER, WAITER } = ROLES;

/**
 * Admin sidebar navigation (DESIGN.md §5).
 * `roles` controls visibility only; the API enforces access.
 * `external: true` items open a different layout (e.g. full-screen kitchen).
 */
export const NAV_ITEMS = [
  { label: 'Dashboard', path: '/admin', icon: LayoutDashboard, end: true, roles: [OWNER, MANAGER, CASHIER, WAITER] },
  { label: 'Orders', path: '/admin/orders', icon: ClipboardList, roles: [OWNER, MANAGER, CASHIER, WAITER] },
  { label: 'Tables & QR', path: '/admin/tables', icon: QrCode, roles: [OWNER, MANAGER, WAITER] },
  {
    label: 'Menu Management',
    icon: UtensilsCrossed,
    roles: [OWNER, MANAGER],
    children: [
      { label: 'Categories', path: '/admin/menu/categories' },
      { label: 'Products', path: '/admin/menu/products' },
    ],
  },
  { label: 'Kitchen Display', path: '/kitchen', icon: ChefHat, roles: [OWNER, MANAGER], external: true },
  { label: 'Customers', path: '/admin/customers', icon: Users, roles: [OWNER, MANAGER, CASHIER] },
  { label: 'Billing & Payments', path: '/admin/billing', icon: CreditCard, roles: [OWNER, MANAGER, CASHIER] },
  { label: 'Reports', path: '/admin/reports', icon: BarChart3, roles: [OWNER, MANAGER] },
  { label: 'Staff Management', path: '/admin/staff', icon: UserCog, roles: [OWNER, MANAGER] },
  { label: 'Settings', path: '/admin/settings', icon: Settings, roles: [OWNER, MANAGER] },
  { label: 'Subscription', path: '/admin/subscription', icon: Crown, roles: [OWNER] },
];

/** Super Admin navigation (DESIGN.md §17). */
export const PLATFORM_NAV = [
  { label: 'Dashboard', path: '/platform', icon: LayoutDashboard, end: true },
  { label: 'Restaurants', path: '/platform/restaurants', icon: Store },
  { label: 'Subscriptions', path: '/platform/subscriptions', icon: Crown },
  { label: 'Plans', path: '/platform/plans', icon: Layers },
  { label: 'Platform Payments', path: '/platform/payments', icon: CreditCard },
  { label: 'Support', path: '/platform/support', icon: LifeBuoy },
  { label: 'Settings', path: '/platform/settings', icon: Settings },
];

const PLATFORM_TRAILS = [
  [/^\/platform\/?$/, 'Dashboard'],
  [/^\/platform\/restaurants$/, 'Restaurants'],
  [/^\/platform\/restaurants\/[^/]+$/, 'Restaurant'],
  [/^\/platform\/subscriptions$/, 'Subscriptions'],
  [/^\/platform\/plans$/, 'Plans'],
  [/^\/platform\/payments$/, 'Platform Payments'],
  [/^\/platform\/support$/, 'Support'],
  [/^\/platform\/settings$/, 'Settings'],
  [/^\/platform\/account\/password$/, 'Change Password'],
];

export function platformBreadcrumb(pathname) {
  const match = PLATFORM_TRAILS.find(([pattern]) => pattern.test(pathname));
  const home = { label: 'Platform', to: '/platform' };
  if (!match || match[1] === 'Dashboard') return [{ label: 'Platform' }, { label: 'Dashboard' }];
  if (match[1] === 'Restaurant') return [home, { label: 'Restaurants', to: '/platform/restaurants' }, { label: 'Restaurant' }];
  return [home, { label: match[1] }];
}

export function visibleNavItems(role) {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

const HOME = { label: 'Dashboard', to: '/admin' };
const MENU = { label: 'Menu Management', to: '/admin/menu/categories' };
const PRODUCTS = { label: 'Products', to: '/admin/menu/products' };

// Breadcrumb trails for built pages (first match wins).
const TRAILS = [
  [/^\/admin\/?$/, [{ label: 'Dashboard' }]],
  [/^\/admin\/orders$/, [HOME, { label: 'Orders' }]],
  [/^\/admin\/billing$/, [HOME, { label: 'Billing & Payments' }]],
  [/^\/admin\/customers$/, [HOME, { label: 'Customers' }]],
  [/^\/admin\/customers\/[^/]+$/, [HOME, { label: 'Customers', to: '/admin/customers' }, { label: 'Customer' }]],
  [/^\/admin\/staff$/, [HOME, { label: 'Staff Management' }]],
  [/^\/admin\/reports$/, [HOME, { label: 'Reports' }]],
  [/^\/admin\/subscription$/, [HOME, { label: 'Subscription' }]],
  [/^\/admin\/billing\/sessions\/[^/]+$/, [HOME, { label: 'Billing & Payments', to: '/admin/billing' }, { label: 'Bill' }]],
  [/^\/admin\/tables$/, [HOME, { label: 'Tables & QR Codes' }]],
  [/^\/admin\/menu\/categories$/, [HOME, MENU, { label: 'Categories' }]],
  [/^\/admin\/menu\/products$/, [HOME, MENU, { label: 'Products' }]],
  [/^\/admin\/menu\/products\/new$/, [HOME, MENU, PRODUCTS, { label: 'Add Product' }]],
  [/^\/admin\/menu\/products\/[^/]+\/edit$/, [HOME, MENU, PRODUCTS, { label: 'Edit Product' }]],
  [/^\/admin\/settings$/, [HOME, { label: 'Settings' }]],
  [/^\/admin\/account\/password$/, [HOME, { label: 'Account' }, { label: 'Change Password' }]],
];

/** Breadcrumb trail for the current admin path. */
export function breadcrumbFor(pathname) {
  const match = TRAILS.find(([pattern]) => pattern.test(pathname));
  return match ? match[1] : [HOME];
}
