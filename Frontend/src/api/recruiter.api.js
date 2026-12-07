import api, { apiRequest, buildPaginationParams } from '../lib/api';

export const recruiterApi = {
  // Jobs CRUD + publish/close
  getRecruiterJobs: (params = {}) =>
    apiRequest(api.get('/jobs', { params: buildPaginationParams(params) })),
  createJob: (payload) => apiRequest(api.post('/jobs', payload)),
  updateJob: (id, payload) => apiRequest(api.put(`/jobs/${id}`, payload)),
  publishJob: (id) => apiRequest(api.patch(`/jobs/${id}/publish`)),
  closeJob: (id) => apiRequest(api.patch(`/jobs/${id}/close`)),

  // Applicants & application status (strictly status, page, limit — no search param)
  getJobApplicants: async (jobId = 'all', filters = {}) => {
    const { status, page, limit } = filters;
    const params = buildPaginationParams({ status, page, limit });

    if (jobId && jobId !== 'all') {
      return apiRequest(api.get(`/jobs/${jobId}/applications`, { params }));
    }

    const jobsRes = await apiRequest(api.get('/jobs', { params: buildPaginationParams({ limit: 50 }) }));
    const jobs = Array.isArray(jobsRes?.jobs)
      ? jobsRes.jobs
      : Array.isArray(jobsRes?.data)
        ? jobsRes.data
        : Array.isArray(jobsRes)
          ? jobsRes
          : [];

    if (jobs.length === 0) {
      return { applicants: [] };
    }

    const results = await Promise.all(
      jobs.map((job) =>
        apiRequest(api.get(`/jobs/${job._id || job.id}/applications`, { params }))
          .then((res) => {
            const list = Array.isArray(res?.applicants)
              ? res.applicants
              : Array.isArray(res?.data)
                ? res.data
                : [];
            return list.map((app) => ({
              ...app,
              jobTitle: app.jobTitle || app.jobId?.title || job.title,
            }));
          })
          .catch(() => [])
      )
    );

    return { applicants: results.flat() };
  },
  updateApplicationStatus: (applicationId, status) =>
    apiRequest(api.patch(`/applications/${applicationId}/status`, { status })),

  // Recruiter profile & companies
  getRecruiterProfile: () => apiRequest(api.get('/recruiters/me')),
  updateRecruiterProfile: (payload) => apiRequest(api.patch('/recruiters/me', payload)),
  getCompanies: (params = {}) =>
    apiRequest(api.get('/companies/me', { params: buildPaginationParams(params) })),
  createCompany: (payload) => apiRequest(api.post('/companies', payload)),
  updateCompany: (id, payload) => apiRequest(api.patch(`/companies/${id}`, payload)),
};

export default recruiterApi;
