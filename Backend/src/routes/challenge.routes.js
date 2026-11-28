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
import {
  executeChallengeCode,
  getMySubmission,
  listChallengeSubmissions,
  listExecutionLanguages,
  listMySubmissions,
  runChallengeCode,
  submitChallengeCode,
} from '../controllers/codeExecution.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { codeExecutionRateLimiter } from '../middleware/rateLimiter.middleware.js';

const challengeRouter = Router();
const challengeManagers = [authenticate, authorize('admin', 'coordinator')];

challengeRouter.get('/manage', ...challengeManagers, listManagedChallenges);
challengeRouter.get('/languages', listExecutionLanguages);
challengeRouter.get('/submissions/me', authenticate, authorize('student'), listMySubmissions);
challengeRouter.get('/submissions/:submissionId', authenticate, authorize('student'), getMySubmission);
challengeRouter.get('/:id/submissions', authenticate, authorize('student'), listChallengeSubmissions);
challengeRouter.get('/', listPublicChallenges);
challengeRouter.post('/:id/run', authenticate, authorize('student'), codeExecutionRateLimiter, runChallengeCode);
challengeRouter.post('/:id/submissions', authenticate, authorize('student'), codeExecutionRateLimiter, submitChallengeCode);
challengeRouter.post('/:slug/execute', authenticate, authorize('student'), codeExecutionRateLimiter, executeChallengeCode);
challengeRouter.get('/:slug', getPublicChallenge);
challengeRouter.post('/', ...challengeManagers, createChallenge);
challengeRouter.put('/:id', ...challengeManagers, updateChallenge);
challengeRouter.delete('/:id', ...challengeManagers, deleteChallenge);
challengeRouter.post('/:id/test-cases', ...challengeManagers, addTestCase);
challengeRouter.put('/:id/test-cases/:caseId', ...challengeManagers, updateTestCase);
challengeRouter.delete('/:id/test-cases/:caseId', ...challengeManagers, deleteTestCase);

export default challengeRouter;
