import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import {
  parseResume,
  getParsedResume,
  confirmParsedResume,
} from '../controllers/resume.controller.js';

const resumeRouter = Router();

resumeRouter.post('/parse', authenticate, authorize('student'), parseResume);
resumeRouter.get('/parsed', authenticate, authorize('student'), getParsedResume);
resumeRouter.patch('/parsed/confirm', authenticate, authorize('student'), confirmParsedResume);

export default resumeRouter;
