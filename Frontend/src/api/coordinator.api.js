import api, { apiRequest, buildPaginationParams } from '../lib/api';

export const coordinatorApi = {
  // Placement drives
  getPlacementDrives: (filters = {}) =>
    apiRequest(api.get('/drives', { params: buildPaginationParams(filters) })),
  createPlacementDrive: (payload) => apiRequest(api.post('/drives', payload)),
  updatePlacementDrive: (id, payload) => apiRequest(api.put(`/drives/${id}`, payload)),
  updateDriveStatus: (id, status) => apiRequest(api.patch(`/drives/${id}/status`, { status })),

  // Scoped students, verification & status
  getCohortStudents: (filters = {}) =>
    apiRequest(api.get('/students', { params: buildPaginationParams(filters) })),
  verifyStudent: (studentId, payload = { verified: true }) =>
    apiRequest(api.patch(`/students/${studentId}/verify`, payload)),
  updateStudentStatus: (studentId, status) =>
    apiRequest(api.patch(`/students/${studentId}/status`, { status })),

  // Coding challenges
  getCoordinatorChallenges: (params = {}) =>
    apiRequest(api.get('/challenges', { params: buildPaginationParams(params) })),
  createCoordinatorChallenge: (payload) => apiRequest(api.post('/challenges', payload)),

  // Alerts (read-only placeholder until broadcast endpoint is mounted)
  getAlerts: async () => [],
};

export default coordinatorApi;
