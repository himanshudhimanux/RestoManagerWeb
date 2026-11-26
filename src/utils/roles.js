// Mirrors server/src/config/constants.js. The backend is the source of truth;
// these are used only to shape the UI.
export const ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  SUPPORT_ADMIN: 'support_admin',
  OWNER: 'owner',
  MANAGER: 'manager',
  CASHIER: 'cashier',
  WAITER: 'waiter',
  KITCHEN_STAFF: 'kitchen_staff',
});

export const PLATFORM_ROLES = [ROLES.SUPER_ADMIN, ROLES.SUPPORT_ADMIN];
export const ADMIN_PANEL_ROLES = [ROLES.OWNER, ROLES.MANAGER, ROLES.CASHIER, ROLES.WAITER];
export const KITCHEN_ROLES = [ROLES.OWNER, ROLES.MANAGER, ROLES.KITCHEN_STAFF];

export const ROLE_LABELS = Object.freeze({
  [ROLES.SUPER_ADMIN]: 'Super Admin',
  [ROLES.SUPPORT_ADMIN]: 'Support Admin',
  [ROLES.OWNER]: 'Owner',
  [ROLES.MANAGER]: 'Manager',
  [ROLES.CASHIER]: 'Cashier',
  [ROLES.WAITER]: 'Waiter',
  [ROLES.KITCHEN_STAFF]: 'Kitchen Staff',
});

/** Landing page after login for each role. */
export function homePathForRole(role) {
  if (PLATFORM_ROLES.includes(role)) return '/platform';
  if (role === ROLES.KITCHEN_STAFF) return '/kitchen';
  return '/admin';
}

export function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}
