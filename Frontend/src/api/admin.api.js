import api, { apiRequest, buildPaginationParams } from '../lib/api';

export const adminApi = {
  // User management
  getAllUsers: (filters = {}) =>
    apiRequest(api.get('/admin/users', { params: buildPaginationParams(filters, { searchKey: 'q' }) })),
  updateUserRole: (userId, role) =>
    apiRequest(api.patch(`/admin/users/${userId}/role`, { role })),
  toggleUserStatus: (userId, isActive) =>
    apiRequest(api.patch(`/admin/users/${userId}/status`, { isActive: Boolean(isActive) })),

  // Analytics
  getAnalytics: () => apiRequest(api.get('/admin/analytics')),

  // Companies
  getCompanies: (params = {}) =>
    apiRequest(api.get('/admin/companies', { params: buildPaginationParams(params, { searchKey: 'q' }) })),
  updateCompany: (id, payload) => apiRequest(api.patch(`/admin/companies/${id}`, payload)),

  // Challenge management
  getProblems: (params = {}) =>
    apiRequest(api.get('/admin/challenges', { params: buildPaginationParams(params, { searchKey: 'q' }) })),
  createProblem: (payload) => apiRequest(api.post('/challenges', payload)),
  deleteProblem: (id) => apiRequest(api.delete(`/challenges/${id}`)),
};

export default adminApi;
