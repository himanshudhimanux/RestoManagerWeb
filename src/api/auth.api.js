import api from './client';

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((res) => res.data.data),
  login: (payload) => api.post('/auth/login', payload).then((res) => res.data.data),
  logout: () => api.post('/auth/logout').then((res) => res.data),
  me: () => api.get('/auth/me').then((res) => res.data.data),
  changePassword: (payload) => api.patch('/auth/password', payload).then((res) => res.data.data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }).then((res) => res.data),
  checkPasswordToken: (token) => api.get('/auth/password-token', { params: { token } }).then((res) => res.data.data),
  resetPassword: (payload) => api.post('/auth/reset-password', payload).then((res) => res.data),
};
