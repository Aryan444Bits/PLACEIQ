import api, { apiRequest, buildPaginationParams } from '../lib/api';

export const recruiterApi = {
  // Jobs CRUD + publish/close
  getRecruiterJobs: (params = {}) =>
    apiRequest(api.get('/jobs', { params: buildPaginationParams(params) })),
  createJob: (payload) => apiRequest(api.post('/jobs', payload)),
  updateJob: (id, payload) => apiRequest(api.put(`/jobs/${id}`, payload)),
  publishJob: (id) => apiRequest(api.patch(`/jobs/${id}/publish`)),
  closeJob: (id) => apiRequest(api.patch(`/jobs/${id}/close`)),

  // Applicants & application status
  getJobApplicants: (jobId = 'all', filters = {}) => {
    const params = buildPaginationParams(filters);
    if (jobId && jobId !== 'all') {
      return apiRequest(api.get(`/jobs/${jobId}/applications`, { params }));
    }
    return apiRequest(api.get('/applications', { params }));
  },
  updateApplicationStatus: (applicationId, status) =>
    apiRequest(api.patch(`/applications/${applicationId}/status`, { status })),

  // Recruiter profile & companies
  getRecruiterProfile: () => apiRequest(api.get('/recruiters/me')),
  updateRecruiterProfile: (payload) => apiRequest(api.put('/recruiters/me', payload)),
  getCompanies: (params = {}) =>
    apiRequest(api.get('/companies', { params: buildPaginationParams(params) })),
  createCompany: (payload) => apiRequest(api.post('/companies', payload)),
  updateCompany: (id, payload) => apiRequest(api.put(`/companies/${id}`, payload)),
};

export default recruiterApi;
