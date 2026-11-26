import api from './client';

const imageForm = (file) => {
  const form = new FormData();
  form.append('image', file);
  return form;
};

export const restaurantApi = {
  getCurrent: () => api.get('/restaurants/current').then((res) => res.data.data),
  updateProfile: (payload) => api.patch('/restaurants/current', payload).then((res) => res.data.data.restaurant),
  updateSettings: (payload) => api.patch('/restaurants/current/settings', payload).then((res) => res.data.data.settings),
  uploadImage: (slot, file) =>
    api.put(`/restaurants/current/${slot}`, imageForm(file)).then((res) => res.data.data.restaurant),
  removeImage: (slot) => api.delete(`/restaurants/current/${slot}`).then((res) => res.data.data.restaurant),
};

export { imageForm };
