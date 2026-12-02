import { Router } from 'express';
import healthRouter from './health.router.js';
import authRouter from './auth.routes.js';
import studentRouter from './student.routes.js';
import resumeRouter from './resume.routes.js';
import challengeRouter from './challenge.routes.js';
import interviewRouter from './interview.routes.js';
import jobRouter from './job.routes.js';
import jobApplicationRouter from './jobApplication.routes.js';
import recruitmentRouter from './recruitment.routes.js';
import placementDriveRouter from './placementDrive.routes.js';
import adminRouter from './admin.routes.js';
import notificationRouter from './notification.routes.js';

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
        roadmaps: '/students/me/roadmap',
        projectReviews: '/students/me/project-reviews',
        challenges: '/challenges',
        interviews: '/interviews',
        jobs: '/jobs',
        applications: '/applications',
        recruitment: '/recruiters/me',
        placementDrives: '/placement-drives',
        admin: '/admin',
        notifications: '/notifications',
      },
    },
  });
});

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/students', studentRouter);
apiRouter.use('/resume', resumeRouter);
apiRouter.use('/challenges', challengeRouter);
apiRouter.use('/interviews', interviewRouter);
apiRouter.use('/jobs', jobRouter);
apiRouter.use('/applications', jobApplicationRouter);
apiRouter.use('/', recruitmentRouter);
apiRouter.use('/placement-drives', placementDriveRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/notifications', notificationRouter);

export default apiRouter;
