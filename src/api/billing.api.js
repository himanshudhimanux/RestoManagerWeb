import api from './client';

const data = (res) => res.data.data;

export const billingApi = {
  open: () => api.get('/billing/open').then((res) => data(res).bills),
  summary: (params) => api.get('/billing/summary', { params }).then(data),
  bill: (sessionId) => api.get(`/billing/sessions/${sessionId}`).then((res) => data(res).bill),
  applyDiscount: (sessionId, payload) => api.put(`/billing/sessions/${sessionId}/discount`, payload).then((res) => data(res).bill),
  removeDiscount: (sessionId) => api.delete(`/billing/sessions/${sessionId}/discount`).then((res) => data(res).bill),
  recordPayment: (sessionId, payload) =>
    api.post(`/billing/sessions/${sessionId}/payments`, payload).then((res) => ({ ...data(res), message: res.data.message })),
  payments: (params) => api.get('/payments', { params }).then((res) => ({ payments: data(res).payments, meta: res.data.meta })),
  refund: (paymentId, payload) => api.post(`/payments/${paymentId}/refunds`, payload).then((res) => data(res).payment),
  invoices: (params) => api.get('/invoices', { params }).then((res) => ({ invoices: data(res).invoices, meta: res.data.meta })),
  invoicePdfUrl: (id) => `/invoices/${id}/pdf`,
  discounts: () => api.get('/discounts').then((res) => data(res).discounts),
  createDiscount: (payload) => api.post('/discounts', payload).then((res) => data(res).discount),
  updateDiscount: (id, payload) => api.patch(`/discounts/${id}`, payload).then((res) => data(res).discount),
  deleteDiscount: (id) => api.delete(`/discounts/${id}`).then((res) => res.data),
};
