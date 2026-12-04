import api, { apiRequest, buildPaginationParams } from '../lib/api';

export const adminApi = {
  // User management
  getAllUsers: (filters = {}) =>
    apiRequest(api.get('/users', { params: buildPaginationParams(filters) })),
  updateUserRole: (userId, role) =>
    apiRequest(api.patch(`/users/${userId}/role`, { role })),
  toggleUserStatus: (userId, status) =>
    apiRequest(api.patch(`/users/${userId}/status`, { status })),

  // Analytics
  getAnalytics: () => apiRequest(api.get('/analytics/overview')),

  // Companies
  getCompanies: (params = {}) =>
    apiRequest(api.get('/companies', { params: buildPaginationParams(params) })),
  createCompany: (payload) => apiRequest(api.post('/companies', payload)),
  updateCompany: (id, payload) => apiRequest(api.put(`/companies/${id}`, payload)),

  // Challenge management (/challenges)
  getProblems: (params = {}) =>
    apiRequest(api.get('/challenges', { params: buildPaginationParams(params) })),
  createProblem: (payload) => apiRequest(api.post('/challenges', payload)),
  deleteProblem: (id) => apiRequest(api.delete(`/challenges/${id}`)),
};

export default adminApi;
