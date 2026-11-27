import { Router } from 'express';
import {
  addTestCase,
  createChallenge,
  deleteChallenge,
  deleteTestCase,
  getPublicChallenge,
  listManagedChallenges,
  listPublicChallenges,
  updateChallenge,
  updateTestCase,
} from '../controllers/challenge.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const challengeRouter = Router();
const challengeManagers = [authenticate, authorize('admin', 'coordinator')];

challengeRouter.get('/manage', ...challengeManagers, listManagedChallenges);
challengeRouter.get('/', listPublicChallenges);
challengeRouter.get('/:slug', getPublicChallenge);
challengeRouter.post('/', ...challengeManagers, createChallenge);
challengeRouter.put('/:id', ...challengeManagers, updateChallenge);
challengeRouter.delete('/:id', ...challengeManagers, deleteChallenge);
challengeRouter.post('/:id/test-cases', ...challengeManagers, addTestCase);
challengeRouter.put('/:id/test-cases/:caseId', ...challengeManagers, updateTestCase);
challengeRouter.delete('/:id/test-cases/:caseId', ...challengeManagers, deleteTestCase);

export default challengeRouter;
