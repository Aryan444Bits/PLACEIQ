import { Router } from 'express';
import healthRouter from './health.router.js';
import authRouter from './auth.routes.js';
import studentRouter from './student.routes.js';
import resumeRouter from './resume.routes.js';

const apiRouter = Router();

apiRouter.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to CareerSync AI API v1',
    data: {
      name: 'CareerSync AI REST API',
      version: 'v1',
      endpoints: {
        health: '/health',
        auth: '/auth',
        students: '/students',
      },
    },
  });
});

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/students', studentRouter);
apiRouter.use('/resume', resumeRouter);

export default apiRouter;
