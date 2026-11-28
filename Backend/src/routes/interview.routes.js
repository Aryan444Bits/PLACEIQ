import { Router } from 'express';
import { createMockInterview, getMockInterview } from '../controllers/mockInterview.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const interviewRouter = Router();

interviewRouter.post('/', authenticate, authorize('student'), createMockInterview);
interviewRouter.get('/:id', authenticate, authorize('student'), getMockInterview);

export default interviewRouter;
