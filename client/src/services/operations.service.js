import api from './api';
import { clean } from '../utils/helpers';

export const purchaseOrdersService = {
  list: (params) => api.get('/purchase-orders', { params: clean(params) }).then((r) => r.data),
  create: (data) => api.post('/purchase-orders', clean(data)).then((r) => r.data),
  receive: (id, data) => api.post(`/purchase-orders/${id}/receive`, clean(data)).then((r) => r.data),
  listReplenishments: (params) =>
    api.get('/purchase-orders/replenishments', { params: clean(params) }).then((r) => r.data),
  createReplenishment: (data) =>
    api.post('/purchase-orders/replenishments', clean(data)).then((r) => r.data),
  approveReplenishment: (id) =>
    api.patch(`/purchase-orders/replenishments/${id}/approve`).then((r) => r.data),
  rejectReplenishment: (id) =>
    api.patch(`/purchase-orders/replenishments/${id}/reject`).then((r) => r.data),
};

export const inventoryService = {
  list: (params) => api.get('/inventory', { params: clean(params) }).then((r) => r.data),
  get: (id) => api.get(`/inventory/${id}`).then((r) => r.data),
  create: (data) => api.post('/inventory', clean(data)).then((r) => r.data),
  recordCounts: (id, data) => api.patch(`/inventory/${id}/counts`, data).then((r) => r.data),
  validate: (id) => api.patch(`/inventory/${id}/validate`).then((r) => r.data),
};

export const dashboardService = {
  overview: (params) => api.get('/dashboard/overview', { params: clean(params) }).then((r) => r.data),
  movementsOverTime: (params) =>
    api.get('/dashboard/movements-over-time', { params: clean(params) }).then((r) => r.data),
  topConsumed: (params) =>
    api.get('/dashboard/top-consumed', { params: clean(params) }).then((r) => r.data),
  consumptionByDepartment: (params) =>
    api.get('/dashboard/consumption-by-department', { params: clean(params) }).then((r) => r.data),
};

// PDF endpoints need the auth header, so we fetch a blob and save it ourselves
export async function downloadPdf(path, params, filename) {
  let response;
  try {
    response = await api.get(`/reports/${path}`, {
      params: clean(params ?? {}),
      responseType: 'blob',
    });
  } catch (error) {
    // Error bodies also arrive as a blob, so read the JSON message out of it
    if (error.response?.data instanceof Blob) {
      error.response.data = JSON.parse(await error.response.data.text());
    }
    throw error;
  }
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
