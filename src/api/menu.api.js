import api from './client';
import { imageForm } from './restaurant.api';

export const categoryApi = {
  list: () => api.get('/categories').then((res) => res.data.data.categories),
  create: (payload) => api.post('/categories', payload).then((res) => res.data.data.category),
  update: (id, payload) => api.patch(`/categories/${id}`, payload).then((res) => res.data.data.category),
  remove: (id) => api.delete(`/categories/${id}`).then((res) => res.data),
  reorder: (categoryIds) => api.patch('/categories/reorder', { categoryIds }).then((res) => res.data.data.categories),
  uploadImage: (id, file) => api.put(`/categories/${id}/image`, imageForm(file)).then((res) => res.data.data.category),
  removeImage: (id) => api.delete(`/categories/${id}/image`).then((res) => res.data.data.category),
};

export const productApi = {
  list: (params) => api.get('/products', { params }).then((res) => ({ products: res.data.data.products, meta: res.data.meta })),
  get: (id) => api.get(`/products/${id}`).then((res) => res.data.data.product),
  create: (payload) => api.post('/products', payload).then((res) => res.data.data.product),
  update: (id, payload) => api.patch(`/products/${id}`, payload).then((res) => res.data.data.product),
  remove: (id) => api.delete(`/products/${id}`).then((res) => res.data),
  uploadImage: (id, file) => api.put(`/products/${id}/image`, imageForm(file)).then((res) => res.data.data.product),
  removeImage: (id) => api.delete(`/products/${id}/image`).then((res) => res.data.data.product),
};
