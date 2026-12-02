import axios from 'axios';
import { API_BASE_URL } from './client';

/*
 * Separate Axios instance for the customer (QR) app. It carries the
 * table-session token, never the staff token, and has no refresh logic:
 * when the session ends the diner simply registers again.
 */
let customerToken = null;
let sessionEndedHandler = null;

export function setCustomerToken(token) {
  customerToken = token;
}

export function setSessionEndedHandler(handler) {
  sessionEndedHandler = handler;
}

const http = axios.create({ baseURL: `${API_BASE_URL}/public`, timeout: 20000 });

http.interceptors.request.use((config) => {
  if (customerToken) config.headers.Authorization = `Bearer ${customerToken}`;
  return config;
});

http.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401 && error.response.data?.code === 'SESSION_ENDED' && sessionEndedHandler) {
      sessionEndedHandler(error.response.data.message);
    }
    return Promise.reject(error);
  },
);

const data = (res) => res.data.data;

export const customerApi = {
  qrInfo: (qrToken) => http.get(`/qr/${qrToken}`).then(data),
  startSession: (qrToken, payload) => http.post(`/qr/${qrToken}/session`, payload).then(data),
  menu: () => http.get('/menu').then(data),
  quote: (items) => http.post('/orders/quote', { items }).then(data),
  placeOrder: (payload) => http.post('/orders', payload).then((res) => data(res).order),
  orders: () => http.get('/orders').then((res) => data(res).orders),
  order: (id) => http.get(`/orders/${id}`).then((res) => data(res).order),
  bill: () => http.get('/bill').then((res) => data(res).bill),
  requestBill: (preference) => http.post('/bill/request', { preference }).then((res) => data(res).bill),
  startPayment: () => http.post('/bill/pay').then((res) => data(res).checkout),
  verifyPayment: (payload) => http.post('/bill/pay/verify', payload).then((res) => data(res).bill),
  invoicePdf: (id) => http.get(`/invoices/${id}/pdf`, { responseType: 'blob' }).then((res) => res.data),
};
