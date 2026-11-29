import { Router } from 'express';
import {
  generateRoadmap,
  getRoadmap,
  getRoadmapProgress,
  regenerateRoadmap,
  updateRoadmapTask,
} from '../controllers/roadmap.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const roadmapRouter = Router();

roadmapRouter.use(authenticate, authorize('student'));
roadmapRouter.post('/', generateRoadmap);
roadmapRouter.get('/', getRoadmap);
roadmapRouter.get('/progress', getRoadmapProgress);
roadmapRouter.patch('/tasks/:stepId', updateRoadmapTask);
roadmapRouter.post('/regenerate', regenerateRoadmap);

export default roadmapRouter;
