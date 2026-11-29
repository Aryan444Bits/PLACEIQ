import { Router } from 'express';
import {
  createMockInterview,
  getMockInterview,
  getMockInterviewHistory,
  getMockInterviewReport,
} from '../controllers/mockInterview.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const interviewRouter = Router();

interviewRouter.post('/', authenticate, authorize('student'), createMockInterview);
interviewRouter.get('/history', authenticate, authorize('student'), getMockInterviewHistory);
interviewRouter.get('/:id/report', authenticate, authorize('student'), getMockInterviewReport);
interviewRouter.get('/:id', authenticate, authorize('student'), getMockInterview);

export default interviewRouter;
