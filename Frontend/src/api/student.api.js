import api, { apiRequest, buildPaginationParams } from '../lib/api';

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

  // ── Resume AI Parse & Confirm ──────────────────────────────────────────────
  parseResume: () => apiRequest(api.post('/resume/parse')),
  getParsedResume: () => apiRequest(api.get('/resume/parsed')),
  confirmParsedResume: (payload = {}) =>
    apiRequest(api.patch('/resume/parsed/confirm', payload)),

  // ── Jobs & Applications ────────────────────────────────────────────────────
  getJobs: (params = {}) =>
    apiRequest(api.get('/jobs', { params: buildPaginationParams(params) })),
  getJobById: (jobId) => apiRequest(api.get(`/jobs/${jobId}`)),
  getMyApplications: (params = {}) =>
    apiRequest(api.get('/applications/me', { params: buildPaginationParams(params) })),
  applyToJob: (jobId, payload = {}) =>
    apiRequest(api.post(`/jobs/${jobId}/applications`, payload)),
  withdrawApplication: (applicationId) =>
    apiRequest(api.patch(`/applications/${applicationId}/withdraw`)),

  // ── Coding Challenges ──────────────────────────────────────────────────────
  getChallenges: (params = {}) =>
    apiRequest(api.get('/challenges', { params: buildPaginationParams(params) })),
  getChallengeById: (slugOrId) =>
    apiRequest(api.get(`/challenges/${slugOrId}`)),
  getMyChallengeSubmissions: (params = {}) =>
    apiRequest(api.get('/challenges/submissions/me', { params: buildPaginationParams(params) })),
  getChallengeSubmission: (submissionId) =>
    apiRequest(api.get(`/challenges/submissions/${submissionId}`)),
  runChallenge: (challengeId, payload) =>
    apiRequest(api.post(`/challenges/${challengeId}/run`, payload)),
  submitChallenge: (challengeId, payload, idempotencyKey) =>
    apiRequest(
      api.post(`/challenges/${challengeId}/submissions`, payload, {
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      })
    ),

  // ── Learning Roadmap ───────────────────────────────────────────────────────
  getRoadmap: () => apiRequest(api.get('/students/me/roadmap')),
  generateRoadmap: (payload = {}) =>
    apiRequest(api.post('/students/me/roadmap', payload)),
  getRoadmapProgress: () => apiRequest(api.get('/students/me/roadmap/progress')),
  updateRoadmapTask: (taskId, payload) =>
    apiRequest(api.patch(`/students/me/roadmap/tasks/${taskId}`, payload)),
  regenerateRoadmap: (payload = {}) =>
    apiRequest(api.post('/students/me/roadmap/regenerate', payload)),

  // ── AI Mock Interview ──────────────────────────────────────────────────────
  createInterview: (payload) => apiRequest(api.post('/interviews', payload)),
  getInterviewHistory: (params = {}) =>
    apiRequest(api.get('/interviews/history', { params: buildPaginationParams(params) })),
  getInterviewById: (interviewId) =>
    apiRequest(api.get(`/interviews/${interviewId}`)),
  getInterviewReport: (interviewId) =>
    apiRequest(api.get(`/interviews/${interviewId}/report`)),

  // ── GitHub / Project Review ────────────────────────────────────────────────
  createProjectReview: (payload) =>
    apiRequest(api.post('/students/me/project-reviews', payload)),
  getProjectReviews: (params = {}) =>
    apiRequest(api.get('/students/me/project-reviews', { params: buildPaginationParams(params) })),
  getProjectReviewById: (reviewId) =>
    apiRequest(api.get(`/students/me/project-reviews/${reviewId}`)),
};

export default studentServiceApi;
