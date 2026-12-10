import api from './api';
import { clean } from '../utils/helpers';

export const stockService = {
  list: (params) => api.get('/stock', { params: clean(params) }).then((r) => r.data),
  alerts: (params) => api.get('/stock/alerts', { params: clean(params) }).then((r) => r.data),
  updateLocation: (warehouseId, productId, locationCode) =>
    api
      .patch(`/stock/warehouses/${warehouseId}/products/${productId}/location`, { locationCode })
      .then((r) => r.data),
};

export const movementsService = {
  list: (params) => api.get('/stock-movements', { params: clean(params) }).then((r) => r.data),
  createEntry: (data) => api.post('/stock-movements/entries', clean(data)).then((r) => r.data),
  createExit: (data) => api.post('/stock-movements/exits', clean(data)).then((r) => r.data),
  createReturn: (data) => api.post('/stock-movements/returns', clean(data)).then((r) => r.data),
  createDisposal: (data) => api.post('/stock-movements/disposals', clean(data)).then((r) => r.data),
  approve: (id) => api.patch(`/stock-movements/${id}/approve`).then((r) => r.data),
  reject: (id, rejectionReason) =>
    api.patch(`/stock-movements/${id}/reject`, clean({ rejectionReason })).then((r) => r.data),
};

export const transfersService = {
  list: (params) => api.get('/transfers', { params: clean(params) }).then((r) => r.data),
  create: (data) => api.post('/transfers', clean(data)).then((r) => r.data),
  receive: (id, data) => api.patch(`/transfers/${id}/receive`, clean(data)).then((r) => r.data),
};
