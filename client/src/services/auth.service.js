import api, { storage } from './api';
import { clean } from '../utils/helpers';

export const authService = {
  login: (credentials) => api.post('/auth/login', credentials).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  changePassword: (data) => api.patch('/auth/change-password', data).then((r) => r.data),
};

export const usersService = {
  list: (params) => api.get('/users', { params: clean(params) }).then((r) => r.data),
  create: (data) => api.post('/users', clean(data)).then((r) => r.data),
  update: (id, data) => api.patch(`/users/${id}`, data).then((r) => r.data),
  archive: (id) => api.patch(`/users/${id}/archive`).then((r) => r.data),
  restore: (id) => api.patch(`/users/${id}/restore`).then((r) => r.data),
  updateMe: (data) =>
    api.patch('/users/me', data).then((r) => {
      storage.saveUser({ ...storage.getUser(), ...r.data });
      return r.data;
    }),
};
