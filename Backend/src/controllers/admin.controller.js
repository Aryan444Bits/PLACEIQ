import adminService from '../services/admin.service.js';
import ApiError from '../utils/apiError.js';

const requireOnlyField = (body, field) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).length !== 1 || !Object.hasOwn(body, field)) {
    throw new ApiError(400, `Request body must contain only ${field}.`, 'INVALID_REQUEST_BODY');
  }
  return body[field];
};

const createAdminController = (service = adminService) => {
  const respond = (operation) => async (req, res, next) => {
    try {
      const data = await operation(req);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  };

  return {
    getAnalytics: respond((req) => service.getAnalytics(req.query)),
    listUsers: respond(async (req) => {
      const result = await service.listUsers(req.query);
      return { users: result.items, pagination: result.pagination };
    }),
    listStudents: respond(async (req) => {
      const result = await service.listStudents(req.query);
      return { students: result.items, pagination: result.pagination };
    }),
    listCoordinators: respond(async (req) => {
      const result = await service.listUsers(req.query, 'coordinator');
      return { coordinators: result.items, pagination: result.pagination };
    }),
    listRecruiters: respond(async (req) => {
      const result = await service.listUsers(req.query, 'recruiter');
      return { recruiters: result.items, pagination: result.pagination };
    }),
    getUserDetails: respond((req) => service.getUserDetails(req.params.userId)),
    setUserActiveStatus: respond(async (req) => ({
      user: await service.setUserActiveStatus(
        req.params.userId,
        requireOnlyField(req.body, 'isActive'),
        req.user._id
      ),
    })),
    setUserRole: respond(async (req) => ({
      user: await service.setUserRole(
        req.params.userId,
        requireOnlyField(req.body, 'role'),
        req.user._id
      ),
    })),
    listCompanies: respond(async (req) => {
      const result = await service.listCompanies(req.query);
      return { companies: result.items, pagination: result.pagination };
    }),
    updateCompanyProfile: respond((req) => service.updateCompanyProfile(req.params.companyId, req.body)),
    setCompanyVerification: respond(async (req) => ({
      company: await service.setCompanyVerification(
        req.params.companyId,
        requireOnlyField(req.body, 'isVerified'),
        req.user._id
      ),
    })),
    listJobs: respond(async (req) => {
      const result = await service.listJobs(req.query);
      return { jobs: result.items, pagination: result.pagination };
    }),
    listChallenges: respond(async (req) => {
      const result = await service.listChallenges(req.query);
      return { challenges: result.items, pagination: result.pagination };
    }),
    listApplications: respond(async (req) => {
      const result = await service.listApplications(req.query);
      return { applications: result.items, pagination: result.pagination };
    }),
    listInterviews: respond(async (req) => {
      const result = await service.listInterviews(req.query);
      return { interviews: result.items, pagination: result.pagination };
    }),
    listProjectReviews: respond(async (req) => {
      const result = await service.listProjectReviews(req.query);
      return { projectReviews: result.items, pagination: result.pagination };
    }),
  };
};

const controller = createAdminController();
export const {
  getAnalytics,
  listUsers,
  listStudents,
  listCoordinators,
  listRecruiters,
  getUserDetails,
  setUserActiveStatus,
  setUserRole,
  listCompanies,
  updateCompanyProfile,
  setCompanyVerification,
  listJobs,
  listChallenges,
  listApplications,
  listInterviews,
  listProjectReviews,
} = controller;
export { createAdminController };
export default controller;
