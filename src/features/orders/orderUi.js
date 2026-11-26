import { ROLES } from '../../utils/roles';

const { OWNER, MANAGER, CASHIER, WAITER, KITCHEN_STAFF } = ROLES;
const ALL = [OWNER, MANAGER, CASHIER, WAITER, KITCHEN_STAFF];

export const ORDER_STATUS_META = {
  new: { label: 'New', tone: 'warning' },
  accepted: { label: 'Accepted', tone: 'primary' },
  preparing: { label: 'Preparing', tone: 'info' },
  ready: { label: 'Ready', tone: 'success' },
  served: { label: 'Served', tone: 'neutral' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

export const PAYMENT_STATUS_META = {
  unpaid: { label: 'Unpaid', tone: 'warning' },
  partially_paid: { label: 'Partly paid', tone: 'info' },
  paid: { label: 'Paid', tone: 'success' },
  refunded: { label: 'Refunded', tone: 'neutral' },
};

export const ITEM_STATUS_META = {
  pending: { label: 'Pending', tone: 'neutral' },
  preparing: { label: 'Preparing', tone: 'info' },
  ready: { label: 'Ready', tone: 'success' },
  served: { label: 'Served', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

// Mirrors server ORDER_TRANSITIONS (UX only — the API enforces the rules).
const TRANSITIONS = {
  new: { accepted: ALL, cancelled: ALL },
  accepted: { preparing: [OWNER, MANAGER, KITCHEN_STAFF], cancelled: [OWNER, MANAGER, CASHIER] },
  preparing: { ready: [OWNER, MANAGER, KITCHEN_STAFF], cancelled: [OWNER, MANAGER, CASHIER] },
  ready: { served: [OWNER, MANAGER, WAITER], cancelled: [OWNER, MANAGER, CASHIER] },
};

const NEXT = {
  new: { status: 'accepted', label: 'Accept' },
  accepted: { status: 'preparing', label: 'Start Preparing' },
  preparing: { status: 'ready', label: 'Mark Ready' },
  ready: { status: 'served', label: 'Mark Served' },
};

/** The forward action this role may take on an order, or null. */
export function nextAction(status, role) {
  const next = NEXT[status];
  return next && TRANSITIONS[status]?.[next.status]?.includes(role) ? next : null;
}

export function canCancel(status, role) {
  return Boolean(TRANSITIONS[status]?.cancelled?.includes(role));
}

export const canUpdateItems = (role) => [OWNER, MANAGER, KITCHEN_STAFF].includes(role);

export const itemCount = (order) => order.items.reduce((n, i) => n + i.quantity, 0);

export const itemOptions = (item) => [item.variant?.name, ...item.addOns.map((a) => a.name)].filter(Boolean).join(', ');
