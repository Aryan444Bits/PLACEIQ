import api, { apiRequest, buildPaginationParams } from '../lib/api';

function parseFileNameFromDisposition(disposition, fallback = 'resume.pdf') {
  if (!disposition || typeof disposition !== 'string') return fallback;
  const match = /filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i.exec(disposition);
  return match?.[1] ? decodeURIComponent(match[1]) : fallback;
}

export const studentServiceApi = {
  // ── Profile & Resume ───────────────────────────────────────────────────────
  getProfile: () => apiRequest(api.get('/students/me')),
  updateProfile: (payload) => apiRequest(api.put('/students/me', payload)),
  getResume: () => apiRequest(api.get('/students/me/resume')),
  uploadResume: (formData) =>
    apiRequest(
      api.post('/students/me/resume', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ),
  deleteResume: () => apiRequest(api.delete('/students/me/resume')),
  downloadResume: async (fallbackName = 'resume.pdf') => {
    const res = await api.get('/students/me/resume/download', {
      responseType: 'blob',
    });
    const fileName = parseFileNameFromDisposition(
      res.headers?.['content-disposition'],
      fallbackName
    );
    return { blob: res.data, fileName };
  },

  // ── Jobs & Applications ────────────────────────────────────────────────────
  getJobs: (params = {}) =>
    apiRequest(api.get('/jobs', { params: buildPaginationParams(params) })),
  getJobById: (jobId) => apiRequest(api.get(`/jobs/${jobId}`)),
  getMyApplications: (params = {}) =>
    apiRequest(api.get('/applications/me', { params: buildPaginationParams(params) })),
  applyToJob: (jobId, payload = {}) =>
    apiRequest(api.post('/applications', { jobId, ...payload })),

  // ── Coding Challenges ──────────────────────────────────────────────────────
  getChallenges: (params = {}) =>
    apiRequest(api.get('/challenges', { params: buildPaginationParams(params) })),
  getChallengeById: (challengeId) =>
    apiRequest(api.get(`/challenges/${challengeId}`)),
  runChallenge: (challengeId, payload) =>
    apiRequest(api.post(`/challenges/${challengeId}/run`, payload)),
  submitChallenge: (challengeId, payload) =>
    apiRequest(api.post(`/challenges/${challengeId}/submit`, payload)),

  // ── Learning Roadmap ───────────────────────────────────────────────────────
  getRoadmap: () => apiRequest(api.get('/roadmap')),
  generateRoadmap: (payload = {}) =>
    apiRequest(api.post('/roadmap/generate', payload)),
  getRoadmapProgress: () => apiRequest(api.get('/roadmap/progress')),
  updateRoadmapTask: (taskId, payload) =>
    apiRequest(api.patch(`/roadmap/tasks/${taskId}`, payload)),
  regenerateRoadmap: (payload = {}) =>
    apiRequest(api.post('/roadmap/regenerate', payload)),

  // ── AI Mock Interview ──────────────────────────────────────────────────────
  createInterview: (payload) => apiRequest(api.post('/interviews', payload)),
  getInterviewHistory: (params = {}) =>
    apiRequest(api.get('/interviews', { params: buildPaginationParams(params) })),
  getInterviewById: (interviewId) =>
    apiRequest(api.get(`/interviews/${interviewId}`)),
  submitInterviewAnswer: (interviewId, payload) =>
    apiRequest(api.post(`/interviews/${interviewId}/answer`, payload)),
  completeInterview: (interviewId) =>
    apiRequest(api.post(`/interviews/${interviewId}/complete`)),
  getInterviewReport: (interviewId) =>
    apiRequest(api.get(`/interviews/${interviewId}/report`)),

  // ── GitHub / Project Review ────────────────────────────────────────────────
  createProjectReview: (payload) =>
    apiRequest(api.post('/project-reviews', payload)),
  getProjectReviews: (params = {}) =>
    apiRequest(api.get('/project-reviews', { params: buildPaginationParams(params) })),
  getProjectReviewById: (reviewId) =>
    apiRequest(api.get(`/project-reviews/${reviewId}`)),
};

export default studentServiceApi;
