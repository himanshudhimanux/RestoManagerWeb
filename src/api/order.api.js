import api from './client';

export const orderApi = {
  list: (params) => api.get('/orders', { params }).then((res) => ({ orders: res.data.data.orders, meta: res.data.meta })),
  active: () => api.get('/orders/active').then((res) => res.data.data.orders),
  get: (id) => api.get(`/orders/${id}`).then((res) => res.data.data.order),
  setStatus: (id, status, reason) =>
    api.patch(`/orders/${id}/status`, reason ? { status, reason } : { status }).then((res) => res.data.data.order),
  setItemStatus: (id, itemId, status) =>
    api.patch(`/orders/${id}/items/${itemId}/status`, { status }).then((res) => res.data.data.order),
};

export const notificationApi = {
  list: () => api.get('/notifications').then((res) => res.data.data),
  markAllRead: () => api.patch('/notifications/read-all').then((res) => res.data),
};
