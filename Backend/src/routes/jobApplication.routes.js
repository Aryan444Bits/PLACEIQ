import { Router } from 'express';
import {
  listMyApplications,
  updateApplicationStatus,
  withdrawApplication,
} from '../controllers/job.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const jobApplicationRouter = Router();

jobApplicationRouter.use(authenticate);
jobApplicationRouter.get('/me', authorize('student'), listMyApplications);
jobApplicationRouter.patch('/:id/withdraw', authorize('student'), withdrawApplication);
jobApplicationRouter.patch('/:id/status', authorize('recruiter', 'coordinator', 'admin'), updateApplicationStatus);

export default jobApplicationRouter;
