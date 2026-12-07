import api, { apiRequest, buildPaginationParams } from '../lib/api';

export const coordinatorApi = {
  // Placement drives
  getPlacementDrives: (filters = {}) =>
    apiRequest(api.get('/placement-drives', { params: buildPaginationParams(filters) })),
  createPlacementDrive: (payload) => apiRequest(api.post('/placement-drives', payload)),
  updatePlacementDrive: (id, payload) => apiRequest(api.put(`/placement-drives/${id}`, payload)),
  updateDriveStatus: (id, status) =>
    apiRequest(api.put(`/placement-drives/${id}`, { status })),

  // Scoped students, verification & status
  getCohortStudents: (filters = {}) =>
    apiRequest(api.get('/students', { params: buildPaginationParams(filters) })),
  verifyStudent: (studentId, statusOrPayload = 'verified') => {
    const status =
      typeof statusOrPayload === 'string'
        ? statusOrPayload
        : statusOrPayload?.status || (statusOrPayload?.verified ? 'verified' : 'rejected');
    return apiRequest(api.patch(`/students/${studentId}/verify`, { status }));
  },
  updateStudentStatus: (studentId, payloadOrStatus) => {
    const body =
      typeof payloadOrStatus === 'string'
        ? { placementStatus: payloadOrStatus }
        : payloadOrStatus;
    return apiRequest(api.patch(`/students/${studentId}/placement-status`, body));
  },

  // Coding challenges
  getCoordinatorChallenges: (params = {}) =>
    apiRequest(api.get('/challenges/manage', { params: buildPaginationParams(params) })),
  createCoordinatorChallenge: (payload) => apiRequest(api.post('/challenges', payload)),

  // Alerts (read-only placeholder until broadcast endpoint is mounted)
  getAlerts: async () => [],
};

export default coordinatorApi;
