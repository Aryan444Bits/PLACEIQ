import { Router } from 'express';
import healthRouter from './health.router.js';
import { successResponse } from '../utils/apiResponse.js';

const apiRouter = Router();

// Root API v1 info endpoint
apiRouter.get('/', (req, res) => {
  return successResponse(
    res,
    {
      name: 'CareerSync AI REST API',
      version: 'v1',
      documentation: 'See README.md for endpoint specifications',
    },
    'Welcome to CareerSync AI API v1'
  );
});

// Health check endpoint at /api/v1/health
apiRouter.use('/health', healthRouter);

export default apiRouter;

