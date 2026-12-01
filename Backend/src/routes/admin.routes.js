import { Router } from 'express';
import {
  getAnalytics,
  getUserDetails,
  listApplications,
  listChallenges,
  listCompanies,
  listCoordinators,
  listInterviews,
  listJobs,
  listProjectReviews,
  listRecruiters,
  listStudents,
  listUsers,
  setCompanyVerification,
  setUserActiveStatus,
  setUserRole,
  updateCompanyProfile,
} from '../controllers/admin.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const adminRouter = Router();

adminRouter.use(authenticate, authorize('admin'));
adminRouter.get('/analytics', getAnalytics);
adminRouter.get('/users', listUsers);
adminRouter.get('/users/:userId', getUserDetails);
adminRouter.patch('/users/:userId/status', setUserActiveStatus);
adminRouter.patch('/users/:userId/role', setUserRole);
adminRouter.get('/students', listStudents);
adminRouter.get('/coordinators', listCoordinators);
adminRouter.get('/recruiters', listRecruiters);
adminRouter.get('/companies', listCompanies);
adminRouter.patch('/companies/:companyId', updateCompanyProfile);
adminRouter.patch('/companies/:companyId/verification', setCompanyVerification);
adminRouter.get('/jobs', listJobs);
adminRouter.get('/challenges', listChallenges);
adminRouter.get('/applications', listApplications);
adminRouter.get('/interviews', listInterviews);
adminRouter.get('/project-reviews', listProjectReviews);

export default adminRouter;
