import api from './api';
import { clean } from '../utils/helpers';

export const categoriesService = {
  list: (params) => api.get('/categories', { params: clean(params) }).then((r) => r.data),
  tree: () => api.get('/categories/tree').then((r) => r.data),
  create: (data) => api.post('/categories', clean(data)).then((r) => r.data),
  update: (id, data) => api.patch(`/categories/${id}`, data).then((r) => r.data),
  archive: (id) => api.patch(`/categories/${id}/archive`).then((r) => r.data),
  restore: (id) => api.patch(`/categories/${id}/restore`).then((r) => r.data),
};

export const productsService = {
  list: (params) => api.get('/products', { params: clean(params) }).then((r) => r.data),
  get: (id) => api.get(`/products/${id}`).then((r) => r.data),
  create: (data) => api.post('/products', clean(data)).then((r) => r.data),
  update: (id, data) => api.patch(`/products/${id}`, clean(data)).then((r) => r.data),
  archive: (id) => api.patch(`/products/${id}/archive`).then((r) => r.data),
  restore: (id) => api.patch(`/products/${id}/restore`).then((r) => r.data),
  serials: (id, params) =>
    api.get(`/products/${id}/serials`, { params: clean(params) }).then((r) => r.data),
};
