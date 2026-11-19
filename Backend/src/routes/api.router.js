import { Router } from 'express';
import healthRouter from './health.router.js';

const apiRouter = Router();

apiRouter.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to CareerSync AI API v1',
    data: {
      name: 'CareerSync AI REST API',
      version: 'v1',
    },
  });
});

apiRouter.use('/health', healthRouter);

export default apiRouter;
