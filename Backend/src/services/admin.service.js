import mongoose from 'mongoose';
import ApiError from '../utils/apiError.js';
import User from '../models/user.model.js';
import StudentProfile from '../models/studentProfile.model.js';
import Company from '../models/company.model.js';
import Job from '../models/job.model.js';
import JobApplication from '../models/jobApplication.model.js';
import CodingChallenge from '../models/codingChallenge.model.js';
import CodingSubmission from '../models/codingSubmission.model.js';
import MockInterview from '../models/mockInterview.model.js';
import ProjectReview from '../models/projectReview.model.js';
import { companyProfileSchema } from '../validators/recruitment.validator.js';

const roles = ['student', 'coordinator', 'recruiter', 'admin'];
const applicationStatuses = ['applied', 'under_review', 'shortlisted', 'rejected', 'selected', 'withdrawn'];
const challengeStatuses = ['draft', 'scheduled', 'published', 'expired'];
const interviewStatuses = ['in_progress', 'completed', 'abandoned'];
const reviewStatuses = ['pending', 'analyzing', 'completed', 'failed'];
const safeUserFields = 'name role isActive isEmailVerified createdAt updatedAt lastLogin coordinatorScopes recruiterProfile.jobTitle';
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const invalidFilter = (message) => new ApiError(400, message, 'INVALID_FILTER');

const parseString = (value, name, { maxLength = 100 } = {}) => {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.length > maxLength) {
    throw invalidFilter(`${name} must be a string no longer than ${maxLength} characters.`);
  }
  const trimmed = value.trim();
  return trimmed || undefined;
};

const parseEnum = (value, name, allowed) => {
  const parsed = parseString(value, name);
  if (parsed === undefined) return undefined;
  if (!allowed.includes(parsed)) throw invalidFilter(`${name} is not a supported filter.`);
  return parsed;
};

const parseBoolean = (value, name) => {
  if (value === undefined) return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw invalidFilter(`${name} must be true or false.`);
};

const parseInteger = (value, name, fallback, { min, max = Number.MAX_SAFE_INTEGER } = {}) => {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) throw invalidFilter(`${name} must be a whole number.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw invalidFilter(`${name} must be between ${min} and ${max}.`);
  }
  return parsed;
};

const parseDate = (value, name) => {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) {
    throw invalidFilter(`${name} must be an ISO date or timestamp.`);
  }
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) throw invalidFilter(`${name} must be a valid date.`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value) && parsed.toISOString().slice(0, 10) !== value) {
    throw invalidFilter(`${name} must be a valid date.`);
  }
  if (name === 'to' && /^\d{4}-\d{2}-\d{2}$/.test(value)) parsed.setUTCHours(23, 59, 59, 999);
  return parsed;
};

const parsePageOptions = (query, {
  statuses,
  roles: roleOptions,
  includeActive = false,
  extraKeys = [],
  allowedKeys,
} = {}) => {
  if (!query || typeof query !== 'object' || Array.isArray(query)) throw invalidFilter('Query filters must be an object.');
  const allowed = new Set(allowedKeys || [
    'page',
    'limit',
    'q',
    'from',
    'to',
    ...(statuses ? ['status'] : []),
    ...(roleOptions ? ['role'] : []),
    ...(includeActive ? ['isActive'] : []),
    ...extraKeys,
  ]);
  const unknown = Object.keys(query).find((key) => !allowed.has(key));
  if (unknown) throw invalidFilter(`Unsupported filter: ${unknown}.`);
  const page = parseInteger(query.page, 'page', 1, { min: 1 });
  const limit = parseInteger(query.limit, 'limit', 20, { min: 1, max: 100 });
  if (page > Math.floor(Number.MAX_SAFE_INTEGER / limit)) throw invalidFilter('page is too large for the selected limit.');
  const q = parseString(query.q, 'q');
  const status = statuses ? parseEnum(query.status, 'status', statuses) : undefined;
  const role = roleOptions ? parseEnum(query.role, 'role', roleOptions) : undefined;
  const isActive = includeActive ? parseBoolean(query.isActive, 'isActive') : undefined;
  const from = parseDate(query.from, 'from');
  const to = parseDate(query.to, 'to');
  if (from && to && from > to) throw new ApiError(400, 'from must be earlier than or equal to to.', 'INVALID_DATE_RANGE');
  const dateRange = from || to
    ? { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) }
    : undefined;
  return {
    page,
    limit,
    skip: (page - 1) * limit,
    q,
    status,
    role,
    isActive,
    dateRange,
  };
};

const pagination = ({ page, limit, total }) => ({
  page,
  limit,
  total,
  pages: Math.ceil(total / limit),
  hasNextPage: page * limit < total,
  hasPreviousPage: page > 1 && total > 0,
});

const searchFilter = (fields, q) => q
  ? { $or: fields.map((field) => ({ [field]: new RegExp(escapeRegex(q), 'i') })) }
  : {};

const makeDateFilter = (dateRange) => dateRange ? { createdAt: dateRange } : {};

const runAggregate = (model, pipeline) => {
  const aggregate = model.aggregate(pipeline);
  if (typeof aggregate.option === 'function') aggregate.option({ allowDiskUse: true });
  return aggregate;
};

const queryPage = async (model, filter, projection, options, populate = []) => {
  const total = await model.countDocuments(filter);
  let request = model.find(filter)
    .select(projection)
    .sort({ createdAt: -1, _id: -1 })
    .skip(options.skip)
    .limit(options.limit);
  for (const population of populate) request = request.populate(population);
  const items = await request.lean();
  return { items, pagination: pagination({ ...options, total }) };
};

export class AdminService {
  constructor({
    UserModel = User,
    StudentProfileModel = StudentProfile,
    CompanyModel = Company,
    JobModel = Job,
    JobApplicationModel = JobApplication,
    CodingChallengeModel = CodingChallenge,
    CodingSubmissionModel = CodingSubmission,
    MockInterviewModel = MockInterview,
    ProjectReviewModel = ProjectReview,
    now = () => new Date(),
  } = {}) {
    this.User = UserModel;
    this.StudentProfile = StudentProfileModel;
    this.Company = CompanyModel;
    this.Job = JobModel;
    this.JobApplication = JobApplicationModel;
    this.CodingChallenge = CodingChallengeModel;
    this.CodingSubmission = CodingSubmissionModel;
    this.MockInterview = MockInterviewModel;
    this.ProjectReview = ProjectReviewModel;
    this.now = now;
  }

  async listUsers(query = {}, roleOverride) {
    const options = parsePageOptions(query, { roles, includeActive: true });
    if (roleOverride && options.role && options.role !== roleOverride) {
      throw invalidFilter(`role must be ${roleOverride} for this user list.`);
    }
    const role = roleOverride || options.role;
    const filter = {
      ...(role ? { role } : {}),
      ...searchFilter(['name', 'email'], options.q),
      ...makeDateFilter(options.dateRange),
    };
    if (options.isActive !== undefined) filter.isActive = options.isActive;
    return queryPage(this.User, filter, safeUserFields, options);
  }

  async listStudents(query = {}) {
    const result = await this.listUsers(query, 'student');
    const ids = result.items.map(({ _id }) => _id);
    const profiles = ids.length
      ? await this.StudentProfile.find({ userId: { $in: ids } })
        .select('userId institution branch batch cgpa targetRole verified skills education')
        .lean()
      : [];
    const profileByUser = new Map(profiles.map((profile) => [String(profile.userId), profile]));
    result.items = result.items.map((user) => ({
      ...user,
      profile: profileByUser.get(String(user._id)) || null,
    }));
    return result;
  }

  async getUserDetails(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw invalidFilter('Invalid user ID.');
    const user = await this.User.findById(id).select(safeUserFields).lean();
    if (!user) throw new ApiError(404, 'User not found.', 'USER_NOT_FOUND');
    const details = { user };
    if (user.role === 'student') {
      details.profile = await this.StudentProfile.findOne({ userId: user._id })
        .select('institution branch batch cgpa targetRole verified skills education')
        .lean();
    } else if (user.role === 'recruiter') {
      details.companies = await this.Company.find({ recruiters: user._id })
        .select('name slug industry isVerified')
        .sort({ name: 1 })
        .lean();
    }
    return details;
  }

  async setUserActiveStatus(id, isActive, requesterId) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw invalidFilter('Invalid user ID.');
    if (typeof isActive !== 'boolean') throw invalidFilter('isActive must be a boolean.');
    if (String(id) === String(requesterId)) {
      throw new ApiError(403, 'Administrators cannot change their own account status.', 'SELF_ACCOUNT_CHANGE_DENIED');
    }
    const target = await this.User.findById(id).select('_id role isActive').lean();
    if (!target) throw new ApiError(404, 'User not found.', 'USER_NOT_FOUND');
    if (target.isActive === isActive) return this.User.findById(id).select(safeUserFields).lean();
    if (!isActive && target.role === 'admin' && target.isActive) {
      const activeAdmins = await this.User.countDocuments({ role: 'admin', isActive: true });
      if (activeAdmins <= 1) throw new ApiError(409, 'The last active administrator cannot be deactivated.', 'LAST_ACTIVE_ADMIN');
    }
    const updated = await this.User.findOneAndUpdate(
      { _id: id, role: target.role, isActive: target.isActive },
      { $set: { isActive }, $inc: { tokenVersion: 1 } },
      { new: true, runValidators: true }
    ).select(safeUserFields).lean();
    if (!updated) throw new ApiError(409, 'The user changed while this request was being processed.', 'USER_UPDATE_CONFLICT');
    return updated;
  }

  async setUserRole(id, role, requesterId) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw invalidFilter('Invalid user ID.');
    if (!roles.includes(role)) throw invalidFilter('role is not a supported role.');
    if (String(id) === String(requesterId)) {
      throw new ApiError(403, 'Administrators cannot change their own role.', 'SELF_ROLE_CHANGE_DENIED');
    }
    const target = await this.User.findById(id).select('_id role isActive').lean();
    if (!target) throw new ApiError(404, 'User not found.', 'USER_NOT_FOUND');
    if (target.role === role) return this.User.findById(id).select(safeUserFields).lean();
    if (target.isActive && target.role === 'admin') {
      const activeAdmins = await this.User.countDocuments({ role: 'admin', isActive: true });
      if (activeAdmins <= 1) throw new ApiError(409, 'The last active administrator cannot be demoted.', 'LAST_ACTIVE_ADMIN');
    }
    const updated = await this.User.findOneAndUpdate(
      { _id: id, role: target.role, isActive: target.isActive },
      { $set: { role }, $inc: { tokenVersion: 1 } },
      { new: true, runValidators: true }
    ).select(safeUserFields).lean();
    if (!updated) throw new ApiError(409, 'The user changed while this request was being processed.', 'USER_UPDATE_CONFLICT');
    return updated;
  }

  async listCompanies(query = {}) {
    const options = parsePageOptions(query, { extraKeys: ['isVerified'] });
    const isVerified = parseBoolean(query.isVerified, 'isVerified');
    const filter = {
      ...searchFilter(['name', 'industry', 'slug'], options.q),
      ...(isVerified !== undefined ? { isVerified } : {}),
      ...makeDateFilter(options.dateRange),
    };
    return queryPage(
      this.Company,
      filter,
      'name slug website logoUrl description industry headquarters isVerified verifiedBy verifiedAt createdAt updatedAt',
      options
    );
  }

  async updateCompanyProfile(id, body) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw invalidFilter('Invalid company ID.');
    const parsed = companyProfileSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        'Company data is invalid.',
        'INVALID_COMPANY',
        parsed.error.issues.map(({ path, message }) => ({ path: path.join('.'), message }))
      );
    }
    const update = { ...parsed.data };
    if (update.name) update.slug = update.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    try {
      const company = await this.Company.findByIdAndUpdate(
        id,
        { $set: update },
        { new: true, runValidators: true }
      ).select('name slug website logoUrl description industry headquarters isVerified verifiedBy verifiedAt createdAt updatedAt')
        .lean();
      if (!company) throw new ApiError(404, 'Company not found.', 'COMPANY_NOT_FOUND');
      return company;
    } catch (error) {
      if (error.code === 11000) throw new ApiError(409, 'A company with that name already exists.', 'COMPANY_EXISTS');
      throw error;
    }
  }

  async setCompanyVerification(id, isVerified, requesterId) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw invalidFilter('Invalid company ID.');
    if (typeof isVerified !== 'boolean') throw invalidFilter('isVerified must be a boolean.');
    const company = await this.Company.findByIdAndUpdate(id, {
      $set: {
        isVerified,
        verifiedBy: isVerified ? requesterId : null,
        verifiedAt: isVerified ? this.now() : null,
      },
    }, { new: true, runValidators: true })
      .select('name slug website logoUrl description industry headquarters isVerified verifiedBy verifiedAt createdAt updatedAt')
      .lean();
    if (!company) throw new ApiError(404, 'Company not found.', 'COMPANY_NOT_FOUND');
    return company;
  }

  async listJobs(query = {}) {
    const options = parsePageOptions(query, { statuses: ['draft', 'published', 'closed', 'archived'] });
    const filter = {
      ...searchFilter(['title', 'location'], options.q),
      ...(options.status ? { status: options.status } : {}),
      ...makeDateFilter(options.dateRange),
    };
    return queryPage(this.Job, filter, 'title companyId recruiterId driveId jobType workplaceType location salaryRange requiredSkills optionalSkills eligibilityCriteria vacancies deadline status applicationsCount createdAt updatedAt', options, [
      { path: 'companyId', select: 'name slug' },
      { path: 'recruiterId', select: 'name role' },
    ]);
  }

  async listChallenges(query = {}) {
    const options = parsePageOptions(query, { statuses: challengeStatuses, extraKeys: ['difficulty'] });
    const difficulty = parseEnum(query.difficulty, 'difficulty', ['easy', 'medium', 'hard']);
    const filter = {
      ...searchFilter(['title', 'topic', 'slug'], options.q),
      ...(options.status ? { status: options.status } : {}),
      ...(difficulty ? { difficulty } : {}),
      ...makeDateFilter(options.dateRange),
    };
    return queryPage(this.CodingChallenge, filter, 'title slug description difficulty topic tags supportedLanguages points maxSubmissions weekNumber status isActive startDate endDate deadline createdBy createdAt updatedAt', options);
  }

  async listApplications(query = {}) {
    const options = parsePageOptions(query, { statuses: applicationStatuses });
    const filter = {
      ...(options.status ? { status: options.status } : {}),
      ...makeDateFilter(options.dateRange),
    };
    return queryPage(this.JobApplication, filter, 'jobId studentId companyId status matchScore createdAt updatedAt', options, [
      { path: 'studentId', select: 'name role' },
      { path: 'jobId', select: 'title status' },
      { path: 'companyId', select: 'name slug' },
    ]);
  }

  async listInterviews(query = {}) {
    const options = parsePageOptions(query, { statuses: interviewStatuses });
    const filter = {
      ...(options.status ? { status: options.status } : {}),
      ...makeDateFilter(options.dateRange),
    };
    return queryPage(this.MockInterview, filter, 'studentId title targetRole category difficulty currentState sessionStatus evaluationStatus overallScore startedAt completedAt createdAt updatedAt', options, [
      { path: 'studentId', select: 'name role' },
    ]);
  }

  async listProjectReviews(query = {}) {
    const options = parsePageOptions(query, { statuses: reviewStatuses });
    const filter = {
      ...(options.status ? { status: options.status } : {}),
      ...makeDateFilter(options.dateRange),
    };
    return queryPage(this.ProjectReview, filter, 'studentId repoName status scores detectedSkills createdAt updatedAt', options, [
      { path: 'studentId', select: 'name role' },
    ]);
  }

  async getAnalytics(query = {}) {
    const options = parsePageOptions(query, { allowedKeys: ['from', 'to'] });
    const now = this.now();
    const eventDate = makeDateFilter(options.dateRange);
    const studentJoin = {
      $lookup: {
        from: this.User.collection.name,
        localField: 'studentId',
        foreignField: '_id',
        as: 'student',
      },
    };
    const studentExists = { $match: { 'student.role': 'student' } };
    const [
      roleCounts,
      activeJobs,
      totalApplications,
      selectedRows,
      activeChallenges,
      codingRows,
      interviewRows,
    ] = await Promise.all([
      runAggregate(this.User, [
        { $group: { _id: '$role', total: { $sum: 1 }, active: { $sum: { $cond: ['$isActive', 1, 0] } } } },
      ]),
      this.Job.countDocuments({
        status: 'published',
        deadline: { $gt: now },
      }),
      this.JobApplication.countDocuments(eventDate),
      runAggregate(this.JobApplication, [
        { $match: { status: 'selected', ...eventDate } },
        { $group: { _id: '$studentId' } },
        studentJoin,
        studentExists,
        { $count: 'total' },
      ]),
      this.CodingChallenge.countDocuments({
        status: 'published',
        isActive: true,
        $and: [
          { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
          { $or: [{ endDate: null }, { endDate: { $gt: now } }] },
        ],
      }),
      runAggregate(this.CodingSubmission, [
        { $match: eventDate },
        studentJoin,
        studentExists,
        { $group: { _id: '$studentId', submissions: { $sum: 1 } } },
        { $group: { _id: null, participants: { $sum: 1 }, submissions: { $sum: '$submissions' } } },
      ]),
      runAggregate(this.MockInterview, [
        { $match: eventDate },
        studentJoin,
        studentExists,
        {
          $group: {
            _id: '$studentId',
            sessions: { $sum: 1 },
            scoreTotal: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$evaluationStatus', 'completed'] }, { $isNumber: '$overallScore' }] },
                  '$overallScore',
                  0,
                ],
              },
            },
            scoredInterviews: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$evaluationStatus', 'completed'] }, { $isNumber: '$overallScore' }] },
                  1,
                  0,
                ],
              },
            },
          },
        },
        {
          $group: {
            _id: null,
            participants: { $sum: 1 },
            sessions: { $sum: '$sessions' },
            scoreTotal: { $sum: '$scoreTotal' },
            scoredInterviews: { $sum: '$scoredInterviews' },
          },
        },
      ]),
    ]);
    const countForRole = (role) => roleCounts.find((entry) => entry._id === role)?.total || 0;
    const totalStudents = countForRole('student');
    const selectedStudents = selectedRows[0]?.total || 0;
    const coding = codingRows[0] || {};
    const interviews = interviewRows[0] || {};
    const interviewScoreCount = interviews.scoredInterviews || 0;
    return {
      totalStudents,
      totalRecruiters: countForRole('recruiter'),
      totalCoordinators: countForRole('coordinator'),
      activeStudents: roleCounts.find((entry) => entry._id === 'student')?.active || 0,
      activeRecruiters: roleCounts.find((entry) => entry._id === 'recruiter')?.active || 0,
      activeCoordinators: roleCounts.find((entry) => entry._id === 'coordinator')?.active || 0,
      activeJobs,
      totalApplications,
      selectedStudents,
      placementPercentage: totalStudents ? Math.round((selectedStudents / totalStudents) * 10000) / 100 : 0,
      activeChallenges,
      codingParticipation: { students: coding.participants || 0, submissions: coding.submissions || 0 },
      mockInterviewParticipation: { students: interviews.participants || 0, sessions: interviews.sessions || 0 },
      averageInterviewScore: interviewScoreCount
        ? Math.round((interviews.scoreTotal / interviewScoreCount) * 100) / 100
        : null,
      interviewScoreCount,
      dateRange: {
        from: options.dateRange?.$gte || null,
        to: options.dateRange?.$lte || null,
      },
    };
  }
}

export const adminService = new AdminService();
export { parsePageOptions };
export default adminService;
