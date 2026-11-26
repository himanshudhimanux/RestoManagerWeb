import api from './client';
import { imageForm } from './restaurant.api';

const data = (res) => res.data.data;

export const customerApi = {
  list: (params) => api.get('/customers', { params }).then((res) => ({ customers: data(res).customers, meta: res.data.meta })),
  summary: () => api.get('/customers/summary').then(data),
  get: (id) => api.get(`/customers/${id}`).then(data),
};

export const staffApi = {
  list: () => api.get('/staff').then((res) => data(res).staff),
  invite: (payload) => api.post('/staff', payload).then((res) => ({ ...data(res), message: res.data.message })),
  update: (id, payload) => api.patch(`/staff/${id}`, payload).then((res) => data(res).staff),
  resendInvite: (id) => api.post(`/staff/${id}/resend-invite`).then((res) => ({ ...data(res), message: res.data.message })),
  passwordReset: (id) => api.post(`/staff/${id}/password-reset`).then((res) => ({ ...data(res), message: res.data.message })),
  uploadAvatar: (id, file) => api.put(`/staff/${id}/avatar`, imageForm(file)).then((res) => data(res).staff),
  removeAvatar: (id) => api.delete(`/staff/${id}/avatar`).then((res) => data(res).staff),
};

export const reportApi = {
  dashboard: () => api.get('/reports/dashboard').then(data),
  get: (type, params) => api.get(`/reports/${type}`, { params }).then(data),
};
