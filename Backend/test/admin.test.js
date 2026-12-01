import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { AdminService } from '../src/services/admin.service.js';
import { createAdminController } from '../src/controllers/admin.controller.js';
import adminRouter from '../src/routes/admin.routes.js';
import { authorize } from '../src/middleware/auth.middleware.js';

const adminId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const studentId = '111111111111111111111111';
const coordinatorId = '222222222222222222222222';
const recruiterId = '333333333333333333333333';
const companyId = '444444444444444444444444';
const now = new Date('2026-12-01T00:00:00.000Z');

const projectUser = (user) => {
  if (!user) return null;
  const { _id, name, role, isActive, isEmailVerified, createdAt, updatedAt, lastLogin, coordinatorScopes, recruiterProfile } = user;
  return {
    _id,
    name,
    role,
    isActive,
    isEmailVerified,
    createdAt,
    updatedAt,
    lastLogin,
    coordinatorScopes,
    ...(recruiterProfile ? { recruiterProfile: { jobTitle: recruiterProfile.jobTitle } } : {}),
  };
};

const makeQuery = (value) => {
  const query = {
    projection: null,
    skipValue: 0,
    limitValue: Infinity,
    select(projection) { this.projection = projection; return this; },
    sort() { return this; },
    skip(value) { this.skipValue = value; return this; },
    limit(value) { this.limitValue = value; return this; },
    populate() { return this; },
    lean() {
      const project = (item) => this.projector ? this.projector(item, this.projection) : item;
      if (Array.isArray(value)) return Promise.resolve(value.slice(this.skipValue, this.skipValue + this.limitValue).map(project));
      return Promise.resolve(value ? project(value) : value);
    },
  };
  return query;
};

const projectRecord = (record, projection) => {
  const result = { _id: record._id };
  for (const field of projection?.split(/\s+/) || []) {
    if (!field || field.startsWith('-')) continue;
    const [root, child] = field.split('.');
    if (child && record[root] && typeof record[root] === 'object') {
      result[root] = { [child]: record[root][child] };
    } else if (Object.hasOwn(record, root)) {
      result[root] = record[root];
    }
  }
  return result;
};

const makeModels = (overrides = {}) => {
  const users = [
    { _id: adminId, name: 'Platform Admin', role: 'admin', isActive: true, isEmailVerified: true, email: 'admin@example.test', password: 'hash', tokenVersion: 4, createdAt: now },
    { _id: studentId, name: 'Sam Student', role: 'student', isActive: true, isEmailVerified: true, email: 'sam@example.test', password: 'hash', tokenVersion: 1, createdAt: now },
    { _id: coordinatorId, name: 'Casey Coordinator', role: 'coordinator', isActive: false, isEmailVerified: true, email: 'casey@example.test', password: 'hash', tokenVersion: 2, coordinatorScopes: [], createdAt: now },
    { _id: recruiterId, name: 'Rory Recruiter', role: 'recruiter', isActive: true, isEmailVerified: true, email: 'rory@example.test', password: 'hash', tokenVersion: 3, recruiterProfile: { jobTitle: 'Talent Lead', phone: 'private' }, createdAt: now },
  ];
  const records = {
    Company: [{ _id: companyId, name: 'Acme', slug: 'acme', recruiters: [recruiterId], isVerified: false, email: 'private' }],
    Job: [{ _id: '555555555555555555555555', title: 'Engineer', status: 'published', description: 'private' }],
    CodingChallenge: [{ _id: '666666666666666666666666', title: 'Challenge', status: 'published', testCases: ['secret'] }],
    JobApplication: [{ _id: '777777777777777777777777', status: 'selected', recruiterNotes: 'private', resumeSnapshot: { fileUrl: 'private' } }],
    MockInterview: [{ _id: '888888888888888888888888', title: 'Interview', interviewContext: { private: true }, overallScore: 90 }],
    ProjectReview: [{ _id: '999999999999999999999999', repoName: 'portfolio', repoUrl: 'private', aiReview: { private: true } }],
  };
  const makeResourceModel = (key) => {
    const model = {
      find(filter) {
        this.lastFilter = filter;
        const query = makeQuery(records[key]);
        query.projector = projectRecord;
        const select = query.select;
        query.select = (projection) => {
          model.lastProjection = projection;
          query.projection = projection;
          return select.call(query, projection);
        };
        return query;
      },
      countDocuments: async () => records[key].length,
      aggregate: async () => [],
      findByIdAndUpdate: (id, update) => {
        const target = records[key].find((item) => item._id === id);
        if (!target) return makeQuery(null);
        Object.assign(target, update.$set);
        const query = makeQuery(target);
        query.projector = projectRecord;
        return query;
      },
    };
    return model;
  };
  const UserModel = {
    collection: { name: 'users' },
    find(filter = {}) {
      this.lastFilter = filter;
      let matches = users.filter((user) => (
        (!filter.role || user.role === filter.role)
        && (filter.isActive === undefined || user.isActive === filter.isActive)
        && (!filter._id?.$in || filter._id.$in.includes(user._id))
        && (!filter.$or || filter.$or.some((condition) => {
          const [field, regex] = Object.entries(condition)[0];
          return regex.test(String(user[field] || ''));
        }))
      ));
      const query = makeQuery(matches.map(projectUser));
      query.select = (projection) => {
        query.projection = projection;
        return query;
      };
      return query;
    },
    findById(id) {
      return makeQuery(projectUser(users.find((user) => user._id === id)));
    },
    countDocuments: async (filter = {}) => users.filter((user) => (
      (!filter.role || user.role === filter.role)
      && (filter.isActive === undefined || user.isActive === filter.isActive)
      && (!filter.$or || filter.$or.some((condition) => {
        const [field, regex] = Object.entries(condition)[0];
        return regex.test(String(user[field] || ''));
      }))
    )).length,
    findOneAndUpdate(filter, update) {
      const target = users.find((user) => user._id === filter._id
        && user.role === filter.role
        && user.isActive === filter.isActive);
      if (target) {
        Object.assign(target, update.$set);
        target.tokenVersion += update.$inc?.tokenVersion || 0;
      }
      return makeQuery(projectUser(target));
    },
    aggregate: async () => [],
  };
  const StudentProfileModel = {
    find(filter) {
      const profile = { userId: studentId, branch: 'CSE', batch: 2027, cgpa: 8.4, enrollmentNumber: 'private' };
      const query = makeQuery(filter.userId?.$in?.includes(studentId) ? [profile] : []);
      query.projector = projectRecord;
      return query;
    },
    findOne: () => {
      const query = makeQuery({ branch: 'CSE', enrollmentNumber: 'private' });
      query.projector = projectRecord;
      return query;
    },
  };
  const CompanyModel = {
    ...makeResourceModel('Company'),
    find(filter) {
      this.lastFilter = filter;
      const selected = filter.recruiters
        ? records.Company.filter((item) => item.recruiters.includes(filter.recruiters))
        : records.Company;
      const query = makeQuery(selected);
      query.projector = projectRecord;
      const select = query.select;
      query.select = (projection) => {
        this.lastProjection = projection;
        query.projection = projection;
        return select.call(query, projection);
      };
      return query;
    },
  };
  const models = {
    UserModel,
    StudentProfileModel,
    CompanyModel,
    JobModel: makeResourceModel('Job'),
    JobApplicationModel: makeResourceModel('JobApplication'),
    CodingChallengeModel: makeResourceModel('CodingChallenge'),
    CodingSubmissionModel: { aggregate: async () => [] },
    MockInterviewModel: makeResourceModel('MockInterview'),
    ProjectReviewModel: makeResourceModel('ProjectReview'),
  };
  return { models: { ...models, ...overrides }, users, records };
};

const makeResponse = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(payload) { this.payload = payload; return this; },
});

const invoke = async (handler, req) => {
  const res = makeResponse();
  let nextError;
  await handler(req, res, (error) => { nextError = error; });
  if (nextError) throw nextError;
  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.success, true);
  return res.payload.data;
};

describe('administrative API and management services', () => {
  test('registers admin-only routes for every administrative endpoint', () => {
    const middleware = adminRouter.stack.filter((layer) => !layer.route);
    assert.equal(middleware[0].handle.name, 'authenticate');
    assert.equal(middleware.length, 2);
    const paths = adminRouter.stack.filter((layer) => layer.route)
      .map((layer) => `${Object.keys(layer.route.methods)[0].toUpperCase()} ${layer.route.path}`);
    assert.deepEqual(paths, [
      'GET /analytics',
      'GET /users',
      'GET /users/:userId',
      'PATCH /users/:userId/status',
      'PATCH /users/:userId/role',
      'GET /students',
      'GET /coordinators',
      'GET /recruiters',
      'GET /companies',
      'PATCH /companies/:companyId',
      'PATCH /companies/:companyId/verification',
      'GET /jobs',
      'GET /challenges',
      'GET /applications',
      'GET /interviews',
      'GET /project-reviews',
    ]);

    const response = makeResponse();
    let calledNext = false;
    authorize('admin')({ user: { role: 'student' } }, response, () => { calledNext = true; });
    assert.equal(response.statusCode, 403);
    assert.equal(calledNext, false);
  });

  test('lists and searches users with bounded pagination and private fields excluded', async () => {
    const { models } = makeModels();
    const service = new AdminService(models);
    const result = await service.listUsers({ q: 'sam', role: 'student', page: '1', limit: '1' });
    assert.equal(result.items.length, 1);
    assert.equal(result.items[0].name, 'Sam Student');
    assert.equal(Object.hasOwn(result.items[0], 'password'), false);
    assert.equal(Object.hasOwn(result.items[0], 'email'), false);
    assert.equal(Object.hasOwn(result.items[0], 'tokenVersion'), false);
    assert.match(models.UserModel.lastFilter.$or[1].email.source, /sam/i);
    assert.deepEqual(result.pagination, {
      page: 1, limit: 1, total: 1, pages: 1, hasNextPage: false, hasPreviousPage: false,
    });
  });

  test('handles invalid filters, invalid ranges, and pagination boundaries', async () => {
    const service = new AdminService(makeModels().models);
    await assert.rejects(service.listUsers({ role: 'superuser' }), { code: 'INVALID_FILTER', statusCode: 400 });
    await assert.rejects(service.listUsers({ isActive: 'yes' }), { code: 'INVALID_FILTER', statusCode: 400 });
    await assert.rejects(service.listUsers({ q: 'x'.repeat(101) }), { code: 'INVALID_FILTER', statusCode: 400 });
    await assert.rejects(service.listJobs({ status: 'unknown' }), { code: 'INVALID_FILTER', statusCode: 400 });
    await assert.rejects(service.listCompanies({ isVerified: '1' }), { code: 'INVALID_FILTER', statusCode: 400 });
    await assert.rejects(service.listUsers({ from: '2026-12-02', to: '2026-12-01' }), { code: 'INVALID_DATE_RANGE', statusCode: 400 });
    await assert.rejects(service.listUsers({ from: '2026-02-31' }), { code: 'INVALID_FILTER', statusCode: 400 });
    await assert.rejects(service.listUsers({ limit: '101' }), { code: 'INVALID_FILTER', statusCode: 400 });
    const beyondLastPage = await service.listUsers({ page: '9', limit: '1' });
    assert.deepEqual(beyondLastPage.items, []);
    assert.equal(beyondLastPage.pagination.hasNextPage, false);
    assert.equal(beyondLastPage.pagination.hasPreviousPage, true);
  });

  test('lists students, coordinators, and recruiters without exposing private profile fields', async () => {
    const { models } = makeModels();
    const service = new AdminService(models);
    const students = await service.listStudents({});
    assert.equal(students.items[0].profile.branch, 'CSE');
    assert.equal(Object.hasOwn(students.items[0].profile, 'enrollmentNumber'), false);
    const coordinators = await service.listUsers({}, 'coordinator');
    assert.equal(coordinators.items[0].role, 'coordinator');
    const recruiters = await service.listUsers({}, 'recruiter');
    assert.equal(recruiters.items[0].role, 'recruiter');
    assert.equal(Object.hasOwn(recruiters.items[0].recruiterProfile, 'phone'), false);
  });

  test('returns user detail and safely rejects missing or invalid IDs', async () => {
    const { models } = makeModels();
    const service = new AdminService(models);
    const details = await service.getUserDetails(studentId);
    assert.equal(details.user.role, 'student');
    assert.equal(details.profile.branch, 'CSE');
    assert.equal(Object.hasOwn(details.user, 'password'), false);
    assert.equal(Object.hasOwn(details.profile, 'enrollmentNumber'), false);
    await assert.rejects(service.getUserDetails('not-an-id'), { code: 'INVALID_FILTER', statusCode: 400 });
    await assert.rejects(service.getUserDetails('bbbbbbbbbbbbbbbbbbbbbbbb'), { code: 'USER_NOT_FOUND', statusCode: 404 });
  });

  test('activates/deactivates users, assigns roles, revokes tokens, and protects admins', async () => {
    const { models, users } = makeModels();
    const service = new AdminService(models);
    const deactivated = await service.setUserActiveStatus(coordinatorId, true, adminId);
    assert.equal(deactivated.isActive, true);
    assert.equal(users.find(({ _id }) => _id === coordinatorId).tokenVersion, 3);
    const promoted = await service.setUserRole(studentId, 'coordinator', adminId);
    assert.equal(promoted.role, 'coordinator');
    assert.equal(users.find(({ _id }) => _id === studentId).tokenVersion, 2);
    await assert.rejects(service.setUserRole(adminId, 'student', adminId), { code: 'SELF_ROLE_CHANGE_DENIED', statusCode: 403 });
    await assert.rejects(service.setUserActiveStatus(adminId, false, adminId), { code: 'SELF_ACCOUNT_CHANGE_DENIED', statusCode: 403 });
    await assert.rejects(service.setUserRole(coordinatorId, 'invalid', adminId), { code: 'INVALID_FILTER', statusCode: 400 });
  });

  test('does not remove the last active administrator or update missing users', async () => {
    const { models, users } = makeModels();
    users.splice(1);
    const service = new AdminService(models);
    await assert.rejects(service.setUserRole(adminId, 'student', studentId), { code: 'LAST_ACTIVE_ADMIN', statusCode: 409 });
    await assert.rejects(service.setUserActiveStatus(adminId, false, studentId), { code: 'LAST_ACTIVE_ADMIN', statusCode: 409 });
    await assert.rejects(service.setUserActiveStatus('bbbbbbbbbbbbbbbbbbbbbbbb', false, adminId), { code: 'USER_NOT_FOUND', statusCode: 404 });
  });

  test('manages company verification and provides paginated management views for all platform records', async () => {
    const { models } = makeModels();
    const service = new AdminService({ ...models, now: () => now });
    const companies = await service.listCompanies({ isVerified: 'false' });
    assert.equal(companies.items[0].name, 'Acme');
    assert.equal(Object.hasOwn(companies.items[0], 'email'), false);
    const company = await service.setCompanyVerification(companyId, true, adminId);
    assert.equal(company.isVerified, true);
    assert.equal(company.verifiedBy, adminId);
    const updatedCompany = await service.updateCompanyProfile(companyId, { name: 'Acme Labs' });
    assert.equal(updatedCompany.name, 'Acme Labs');
    assert.equal(updatedCompany.slug, 'acme-labs');
    assert.equal((await service.listJobs({ status: 'published' })).items.length, 1);
    assert.equal((await service.listChallenges({ difficulty: 'easy' })).items.length, 1);
    assert.equal((await service.listApplications({ status: 'selected' })).items.length, 1);
    assert.equal((await service.listInterviews({ status: 'completed' })).items.length, 1);
    assert.equal((await service.listProjectReviews({ status: 'completed' })).items.length, 1);
    assert.equal(models.JobApplicationModel.lastProjection.includes('resumeSnapshot'), false);
    assert.equal(models.MockInterviewModel.lastProjection.includes('interviewContext'), false);
    assert.equal(models.ProjectReviewModel.lastProjection.includes('repoUrl'), false);
  });

  test('calculates analytics with aggregation pipelines, date filters, and empty-data defaults', async () => {
    const { models } = makeModels();
    const seen = {};
    models.UserModel.aggregate = async (pipeline) => {
      seen.users = pipeline;
      return [
        { _id: 'student', total: 10, active: 8 },
        { _id: 'recruiter', total: 2, active: 2 },
        { _id: 'coordinator', total: 1, active: 1 },
      ];
    };
    models.JobModel.countDocuments = async (filter) => {
      seen.jobs = filter;
      return 3;
    };
    models.JobApplicationModel.countDocuments = async (filter) => {
      seen.applications = filter;
      return 5;
    };
    models.JobApplicationModel.aggregate = async (pipeline) => {
      seen.selected = pipeline;
      return [{ total: 2 }];
    };
    models.CodingChallengeModel.countDocuments = async (filter) => {
      seen.challenges = filter;
      return 4;
    };
    models.CodingSubmissionModel.aggregate = async (pipeline) => {
      seen.coding = pipeline;
      return [{ participants: 2, submissions: 8 }];
    };
    models.MockInterviewModel.aggregate = async (pipeline) => {
      seen.interviews = pipeline;
      return [{ participants: 3, sessions: 4, scoreTotal: 260, scoredInterviews: 3 }];
    };
    const service = new AdminService({ ...models, now: () => now });
    const result = await service.getAnalytics({ from: '2026-11-01', to: '2026-11-30' });
    assert.equal(result.totalStudents, 10);
    assert.equal(result.totalRecruiters, 2);
    assert.equal(result.totalCoordinators, 1);
    assert.equal(result.activeJobs, 3);
    assert.equal(result.totalApplications, 5);
    assert.equal(result.selectedStudents, 2);
    assert.equal(result.placementPercentage, 20);
    assert.equal(result.activeChallenges, 4);
    assert.deepEqual(result.codingParticipation, { students: 2, submissions: 8 });
    assert.deepEqual(result.mockInterviewParticipation, { students: 3, sessions: 4 });
    assert.equal(result.averageInterviewScore, 86.67);
    assert.equal(seen.applications.createdAt.$gte.toISOString(), '2026-11-01T00:00:00.000Z');
    assert.equal(seen.applications.createdAt.$lte.toISOString(), '2026-11-30T23:59:59.999Z');
    assert.ok(seen.selected.some((stage) => stage.$lookup));
    assert.ok(seen.coding.some((stage) => stage.$lookup));
    assert.ok(seen.interviews.some((stage) => stage.$lookup));

    models.UserModel.aggregate = async () => [];
    models.JobModel.countDocuments = async () => 0;
    models.JobApplicationModel.countDocuments = async () => 0;
    models.JobApplicationModel.aggregate = async () => [];
    models.CodingChallengeModel.countDocuments = async () => 0;
    models.CodingSubmissionModel.aggregate = async () => [];
    models.MockInterviewModel.aggregate = async () => [];
    const empty = await service.getAnalytics({});
    assert.equal(empty.totalStudents, 0);
    assert.equal(empty.placementPercentage, 0);
    assert.equal(empty.averageInterviewScore, null);
    assert.deepEqual(empty.codingParticipation, { students: 0, submissions: 0 });
  });

  test('runs every registered endpoint handler and rejects extra mutation fields', async () => {
    const service = new AdminService(makeModels().models);
    const controller = createAdminController(service);
    const base = { user: { _id: adminId, role: 'admin' }, query: {}, params: {}, body: {} };
    const endpoints = [
      [controller.getAnalytics, { ...base }],
      [controller.listUsers, { ...base }],
      [controller.listStudents, { ...base }],
      [controller.listCoordinators, { ...base }],
      [controller.listRecruiters, { ...base }],
      [controller.getUserDetails, { ...base, params: { userId: studentId } }],
      [controller.setUserActiveStatus, { ...base, params: { userId: coordinatorId }, body: { isActive: true } }],
      [controller.setUserRole, { ...base, params: { userId: studentId }, body: { role: 'coordinator' } }],
      [controller.listCompanies, { ...base }],
      [controller.updateCompanyProfile, { ...base, params: { companyId }, body: { description: 'Updated company description' } }],
      [controller.setCompanyVerification, { ...base, params: { companyId }, body: { isVerified: true } }],
      [controller.listJobs, { ...base }],
      [controller.listChallenges, { ...base }],
      [controller.listApplications, { ...base }],
      [controller.listInterviews, { ...base }],
      [controller.listProjectReviews, { ...base }],
    ];
    for (const [handler, request] of endpoints) await invoke(handler, request);
    await assert.rejects(
      invoke(controller.setUserRole, {
        ...base,
        params: { userId: studentId },
        body: { role: 'admin', tokenVersion: 0 },
      }),
      { code: 'INVALID_REQUEST_BODY', statusCode: 400 }
    );
  });
});
