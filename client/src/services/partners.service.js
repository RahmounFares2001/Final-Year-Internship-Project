import api from './api';
import { clean } from '../utils/helpers';

export const suppliersService = {
  list: (params) => api.get('/suppliers', { params: clean(params) }).then((r) => r.data),
  get: (id) => api.get(`/suppliers/${id}`).then((r) => r.data),
  create: (data) => api.post('/suppliers', clean(data)).then((r) => r.data),
  update: (id, data) => api.patch(`/suppliers/${id}`, clean(data)).then((r) => r.data),
  archive: (id) => api.patch(`/suppliers/${id}/archive`).then((r) => r.data),
  restore: (id) => api.patch(`/suppliers/${id}/restore`).then((r) => r.data),
  deliveries: (id, params) =>
    api.get(`/suppliers/${id}/deliveries`, { params: clean(params) }).then((r) => r.data),
  addContact: (id, data) => api.post(`/suppliers/${id}/contacts`, clean(data)).then((r) => r.data),
  updateContact: (id, contactId, data) =>
    api.patch(`/suppliers/${id}/contacts/${contactId}`, clean(data)).then((r) => r.data),
  removeContact: (id, contactId) =>
    api.delete(`/suppliers/${id}/contacts/${contactId}`).then((r) => r.data),
};

export const warehousesService = {
  list: (params) => api.get('/warehouses', { params: clean(params) }).then((r) => r.data),
  create: (data) => api.post('/warehouses', clean(data)).then((r) => r.data),
  update: (id, data) => api.patch(`/warehouses/${id}`, clean(data)).then((r) => r.data),
  archive: (id) => api.patch(`/warehouses/${id}/archive`).then((r) => r.data),
  restore: (id) => api.patch(`/warehouses/${id}/restore`).then((r) => r.data),
};
