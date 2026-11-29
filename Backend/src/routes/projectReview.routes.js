import { Router } from 'express';
import {
  createProjectReview,
  getProjectReview,
  getProjectReviewHistory,
} from '../controllers/projectReview.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const projectReviewRouter = Router();

projectReviewRouter.use(authenticate, authorize('student'));
projectReviewRouter.post('/', createProjectReview);
projectReviewRouter.get('/', getProjectReviewHistory);
projectReviewRouter.get('/:id', getProjectReview);

export default projectReviewRouter;
