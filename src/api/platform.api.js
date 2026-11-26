import api from './client';

const data = (res) => res.data.data;
const paged = (key) => (res) => ({ [key]: data(res)[key], meta: res.data.meta });

export const platformApi = {
  dashboard: () => api.get('/platform/dashboard').then(data),
  restaurants: (params) => api.get('/platform/restaurants', { params }).then(paged('restaurants')),
  restaurant: (id) => api.get(`/platform/restaurants/${id}`).then(data),
  setRestaurantStatus: (id, payload) => api.patch(`/platform/restaurants/${id}/status`, payload).then((res) => res.data),
  updateSubscription: (id, payload) => api.patch(`/platform/restaurants/${id}/subscription`, payload).then((res) => data(res).subscription),
  recordPayment: (id, payload) => api.post(`/platform/restaurants/${id}/payments`, payload).then((res) => data(res).payment),
  supportView: (id, view, reason) => api.get(`/platform/restaurants/${id}/support/${view}`, { params: { reason } }).then(data),
  supportLog: (params) => api.get('/platform/support/log', { params }).then(paged('logs')),
  subscriptions: (params) => api.get('/platform/subscriptions', { params }).then(paged('subscriptions')),
  payments: (params) => api.get('/platform/payments', { params }).then(paged('payments')),
  plans: () => api.get('/platform/plans').then((res) => data(res).plans),
  createPlan: (payload) => api.post('/platform/plans', payload).then((res) => data(res).plan),
  updatePlan: (id, payload) => api.patch(`/platform/plans/${id}`, payload).then((res) => data(res).plan),
  settings: () => api.get('/platform/settings').then((res) => data(res).settings),
  updateSettings: (payload) => api.patch('/platform/settings', payload).then((res) => data(res).settings),
  admins: () => api.get('/platform/admins').then((res) => data(res).admins),
  inviteAdmin: (payload) => api.post('/platform/admins', payload).then((res) => ({ ...data(res), message: res.data.message })),
  updateAdmin: (id, payload) => api.patch(`/platform/admins/${id}`, payload).then((res) => data(res).admin),
};

export const subscriptionApi = {
  status: () => api.get('/subscription/status').then(data),
  get: () => api.get('/subscription').then(data),
  checkout: (payload) => api.post('/subscription/checkout', payload).then((res) => data(res).checkout),
  verify: (payload) => api.post('/subscription/checkout/verify', payload).then((res) => ({ ...data(res), message: res.data.message })),
};

export const SUBSCRIPTION_META = {
  trialing: { label: 'Free trial', tone: 'info' },
  active: { label: 'Active', tone: 'success' },
  past_due: { label: 'Payment due', tone: 'warning' },
  expired: { label: 'Expired', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};
