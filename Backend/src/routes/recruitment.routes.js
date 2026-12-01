import { Router } from 'express';
import {
  assignCoordinatorScopes,
  createCompany,
  getRecruiterProfile,
  listMyCompanies,
  updateCompany,
  updateRecruiterProfile,
} from '../controllers/recruitment.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const recruitmentRouter = Router();

recruitmentRouter.get('/recruiters/me', authenticate, authorize('recruiter'), getRecruiterProfile);
recruitmentRouter.patch('/recruiters/me', authenticate, authorize('recruiter'), updateRecruiterProfile);
recruitmentRouter.get('/companies/me', authenticate, authorize('recruiter'), listMyCompanies);
recruitmentRouter.post('/companies', authenticate, authorize('recruiter'), createCompany);
recruitmentRouter.patch('/companies/:companyId', authenticate, authorize('recruiter'), updateCompany);
recruitmentRouter.put('/coordinators/:coordinatorId/scopes', authenticate, authorize('admin'), assignCoordinatorScopes);

export default recruitmentRouter;
