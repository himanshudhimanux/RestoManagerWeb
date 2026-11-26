import api from './client';

export const tableApi = {
  list: (params) => api.get('/tables', { params }).then((res) => res.data.data.tables),
  create: (payload) => api.post('/tables', payload).then((res) => res.data.data.table),
  bulkCreate: (payload) => api.post('/tables/bulk', payload).then((res) => res.data.data.tables),
  update: (id, payload) => api.patch(`/tables/${id}`, payload).then((res) => res.data.data.table),
  remove: (id) => api.delete(`/tables/${id}`).then((res) => res.data),
  regenerateQr: (id) => api.post(`/tables/${id}/qr/regenerate`).then((res) => res.data.data.table),
  closeSession: (id, body) => api.post(`/tables/${id}/session/close`, body).then((res) => res.data.data.table),
  qrPngUrl: (id, size = 512) => `/tables/${id}/qr.png?size=${size}`,
  qrPdfUrl: (ids) => (ids?.length ? `/tables/qr.pdf?ids=${ids.join(',')}` : '/tables/qr.pdf'),
};
