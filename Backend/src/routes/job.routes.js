import { Router } from 'express';
import {
  applyToJob,
  closeJob,
  createJob,
  deleteOrArchiveJob,
  getJob,
  listApplicants,
  listJobRecommendations,
  matchJobCandidates,
  getJobRecommendation,
  listJobs,
  publishJob,
  updateJobRecommendationStatus,
  updateJob,
} from '../controllers/job.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const jobRouter = Router();

jobRouter.use(authenticate);
jobRouter.get('/', authorize('student', 'recruiter', 'coordinator', 'admin'), listJobs);
jobRouter.post('/', authorize('recruiter', 'coordinator', 'admin'), createJob);
jobRouter.post('/:id/match-candidates', authorize('recruiter'), matchJobCandidates);
jobRouter.get('/:id/recommendations', authorize('recruiter'), listJobRecommendations);
jobRouter.get('/:id/recommendations/:studentId', authorize('recruiter'), getJobRecommendation);
jobRouter.patch('/:id/recommendations/:studentId/shortlist', authorize('recruiter'), updateJobRecommendationStatus);
jobRouter.get('/:id/applications', authorize('recruiter', 'coordinator', 'admin'), listApplicants);
jobRouter.post('/:id/applications', authorize('student'), applyToJob);
jobRouter.patch('/:id/publish', authorize('recruiter', 'coordinator', 'admin'), publishJob);
jobRouter.patch('/:id/close', authorize('recruiter', 'coordinator', 'admin'), closeJob);
jobRouter.get('/:id', authorize('student', 'recruiter', 'coordinator', 'admin'), getJob);
jobRouter.put('/:id', authorize('recruiter', 'coordinator', 'admin'), updateJob);
jobRouter.delete('/:id', authorize('recruiter', 'coordinator', 'admin'), deleteOrArchiveJob);

export default jobRouter;
