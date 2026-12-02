import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { JobApplicationService } from '../src/services/jobApplication.service.js';
import { Job } from '../src/models/job.model.js';
import { JobApplication } from '../src/models/jobApplication.model.js';
import { validateCreateJob, validateUpdateJob } from '../src/validators/job.validator.js';

const studentId = '111111111111111111111111';
const recruiterId = '333333333333333333333333';
const companyId = '444444444444444444444444';
const jobId = '555555555555555555555555';
const resumeId = '666666666666666666666666';
const applicationId = '777777777777777777777777';
const fixedNow = new Date('2026-01-01T12:00:00.000Z');

const query = (value) => {
  const result = {
    select() { return result; },
    populate() { return result; },
    sort() { return result; },
    skip() { return result; },
    limit() { return result; },
    lean() { return result; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
  return result;
};

const makeJob = (overrides = {}) => ({
  _id: jobId,
  companyId,
  recruiterId,
  status: 'published',
  deadline: new Date('2026-02-01T00:00:00.000Z'),
  applicationsCount: 0,
  eligibilityCriteria: {
    minCgpa: 7,
    allowedBranches: ['CSE'],
    allowedBatches: [2026],
    maxActiveBacklogs: 0,
  },
  ...overrides,
});

const makeProfile = (overrides = {}) => ({
  userId: studentId,
  verified: 'verified',
  branch: 'CSE',
  batch: 2026,
  cgpa: 8,
  academicHistory: { activeBacklogs: 0 },
  ...overrides,
});

const makeResume = (overrides = {}) => ({
  _id: resumeId,
  studentId,
  isActive: true,
  parsingStatus: 'completed',
  confirmedAt: fixedNow,
  fileName: 'resume.pdf',
  fileUrl: 'https://storage.example/resume.pdf',
  fileSize: 1024,
  mimeType: 'application/pdf',
  checksum: 'a'.repeat(64),
  ...overrides,
});

const createApplyHarness = ({
  job = makeJob(),
  profile = makeProfile(),
  resume = makeResume(),
  existingApplication = null,
  createError = null,
  activeStudent = true,
} = {}) => {
  let application = existingApplication;
  const counters = { reservations: 0, releases: 0, creates: 0 };
  const models = {
    now: () => fixedNow,
    User: {
      findOne: () => query(activeStudent ? { _id: studentId } : null),
    },
    StudentProfile: {
      findOne: () => query(profile),
    },
    Job: {
      findOne: () => query(job.status === 'published' && job.deadline > fixedNow ? job : null),
      findById: () => query(job),
      async findOneAndUpdate(filter, update) {
        counters.reservations += 1;
        if (job.status !== 'published' || job.deadline <= fixedNow) return null;
        job.applicationsCount += update.$inc.applicationsCount;
        return job;
      },
      async updateOne(filter, update) {
        if (update.$inc.applicationsCount < 0) counters.releases += 1;
        job.applicationsCount += update.$inc.applicationsCount;
      },
    },
    Resume: {
      findOne: (filter) => query(
        resume
        && String(resume.studentId) === String(filter.studentId)
        && resume.isActive
        && resume.parsingStatus === 'completed'
        && resume.confirmedAt
          ? resume
          : null
      ),
      async exists() { return Boolean(resume); },
    },
    JobApplication: {
      findOne: () => query(application),
      async create(values) {
        counters.creates += 1;
        if (createError) throw createError;
        application = { _id: applicationId, ...values };
        return application;
      },
    },
  };
  return {
    service: new JobApplicationService(models),
    counters,
    get application() { return application; },
    job,
  };
};

describe('Job application service', () => {
  test('applies with a verified resume snapshot and increments the application count', async () => {
    const harness = createApplyHarness();
    const application = await harness.service.applyToJob({ _id: studentId }, jobId, resumeId);

    assert.equal(application.status, 'applied');
    assert.equal(application.resumeSnapshot.fileName, 'resume.pdf');
    assert.equal(application.resumeSnapshot.fileUrl, 'https://storage.example/resume.pdf');
    assert.equal(application.statusHistory[0].status, 'applied');
    assert.equal(harness.job.applicationsCount, 1);
    assert.equal(harness.counters.creates, 1);
  });

  test('rejects duplicate applications before reserving another application slot', async () => {
    const harness = createApplyHarness({
      existingApplication: { _id: applicationId, jobId, studentId },
    });

    await assert.rejects(
      harness.service.applyToJob({ _id: studentId }, jobId, resumeId),
      { code: 'DUPLICATE_APPLICATION', statusCode: 409 }
    );
    assert.equal(harness.counters.reservations, 0);
    assert.equal(harness.job.applicationsCount, 0);
  });

  test('rejects ineligible applicants without reserving or creating an application', async () => {
    const harness = createApplyHarness({ profile: makeProfile({ cgpa: 6.5 }) });

    await assert.rejects(
      harness.service.applyToJob({ _id: studentId }, jobId, resumeId),
      { code: 'JOB_NOT_ELIGIBLE', statusCode: 403 }
    );
    assert.equal(harness.counters.reservations, 0);
    assert.equal(harness.counters.creates, 0);
  });

  test('rejects a job closed between initial lookup and atomic application reservation', async () => {
    const job = makeJob({ status: 'closed' });
    const harness = createApplyHarness({ job });
    harness.service.jobModel.findOne = () => query(null);

    await assert.rejects(
      harness.service.applyToJob({ _id: studentId }, jobId, resumeId),
      { code: 'JOB_CLOSED', statusCode: 409 }
    );
    assert.equal(harness.counters.creates, 0);
  });

  test('rejects invalid IDs, inactive students, and expired job deadlines', async () => {
    const harness = createApplyHarness();
    await assert.rejects(
      harness.service.applyToJob({ _id: studentId }, 'invalid-id', resumeId),
      { code: 'INVALID_ID', statusCode: 400 }
    );

    const inactiveHarness = createApplyHarness({ activeStudent: false });
    await assert.rejects(
      inactiveHarness.service.applyToJob({ _id: studentId }, jobId, resumeId),
      { code: 'STUDENT_ACCOUNT_INACTIVE', statusCode: 403 }
    );

    const expiredHarness = createApplyHarness({
      job: makeJob({ deadline: new Date('2025-12-31T23:59:59.000Z') }),
    });
    await assert.rejects(
      expiredHarness.service.applyToJob({ _id: studentId }, jobId, resumeId),
      { code: 'JOB_DEADLINE_PASSED', statusCode: 409 }
    );
  });

  test('rejects a resume that is not owned, active, parsed, and confirmed', async () => {
    const harness = createApplyHarness({ resume: null });

    await assert.rejects(
      harness.service.applyToJob({ _id: studentId }, jobId, resumeId),
      { code: 'RESUME_NOT_FOUND', statusCode: 404 }
    );
    assert.equal(harness.counters.reservations, 0);
  });

  test('does not allow a recruiter to manage a company that has not authorized them', async () => {
    const service = new JobApplicationService({
      now: () => fixedNow,
      Company: { findById: () => query({ _id: companyId, recruiters: ['888888888888888888888888'] }) },
      Job: { create: async () => assert.fail('Unauthorized recruiter must not create a job') },
    });

    await assert.rejects(
      service.createJob(
        { _id: recruiterId, role: 'recruiter' },
        {
          companyId,
          deadline: '2026-02-01T00:00:00.000Z',
        }
      ),
      { code: 'COMPANY_ACCESS_DENIED', statusCode: 403 }
    );
  });

  test('limits coordinator job access to assigned placement-drive scope', async () => {
    const driveId = '888888888888888888888888';
    const drive = {
      _id: driveId,
      institution: 'Example University',
      branches: ['CSE'],
      batches: [2026],
    };
    const service = new JobApplicationService({
      PlacementDrive: { findById: () => query(drive) },
    });
    const job = { driveId };
    const inScopeCoordinator = {
      _id: recruiterId,
      role: 'coordinator',
      coordinatorScopes: [{ institution: 'Example University', branches: ['CSE'], batches: [2026] }],
    };
    const outOfScopeCoordinator = {
      ...inScopeCoordinator,
      coordinatorScopes: [{ institution: 'Other University', branches: [], batches: [] }],
    };

    await service.assertJobAccess(job, inScopeCoordinator);
    await assert.rejects(
      service.assertJobAccess(job, outOfScopeCoordinator),
      { code: 'COORDINATOR_SCOPE_DENIED', statusCode: 403 }
    );
    await assert.rejects(
      service.assertJobAccess({ companyId }, { _id: recruiterId, role: 'coordinator', coordinatorScopes: [] }),
      { code: 'COORDINATOR_SCOPE_DENIED', statusCode: 403 }
    );
  });

  test('filters coordinator applicants to students in assigned institution, branch, and batch scope', async () => {
    const driveId = '888888888888888888888888';
    const drive = {
      _id: driveId,
      institution: 'Example University',
      branches: ['CSE'],
      batches: [2026],
    };
    const profile = { userId: studentId, branch: 'CSE', batch: 2026 };
    let applicationFilter;
    const service = new JobApplicationService({
      Job: { findById: () => query(makeJob({ driveId })) },
      PlacementDrive: { findById: () => query(drive) },
      StudentProfile: {
        find: () => query([profile]),
      },
      JobApplication: {
        find(filter) {
          applicationFilter = filter;
          return query([{ studentId: { _id: studentId, name: 'Student' } }]);
        },
        async countDocuments() { return 1; },
      },
    });

    await service.listApplicants(jobId, {
      _id: recruiterId,
      role: 'coordinator',
      coordinatorScopes: [{ institution: 'Example University', branches: ['CSE'], batches: [2026] }],
    }, { page: 1, limit: 10 });

    assert.deepEqual(applicationFilter.studentId.$in, [studentId]);
  });

  test('releases the atomic application reservation when the unique index rejects a concurrent duplicate', async () => {
    const duplicateError = Object.assign(new Error('duplicate key'), { code: 11000 });
    const harness = createApplyHarness({ createError: duplicateError });

    await assert.rejects(
      harness.service.applyToJob({ _id: studentId }, jobId, resumeId),
      { code: 'DUPLICATE_APPLICATION', statusCode: 409 }
    );
    assert.equal(harness.job.applicationsCount, 0);
    assert.equal(harness.counters.releases, 1);
  });

  test('keeps the submitted resume snapshot available in history after the resume is removed', async () => {
    const harness = createApplyHarness();
    const submitted = await harness.service.applyToJob({ _id: studentId }, jobId, resumeId);
    harness.service.applicationModel.find = () => query([submitted]);
    harness.service.applicationModel.countDocuments = async () => 1;

    const history = await harness.service.listMyApplications({ _id: studentId }, { page: 1, limit: 10 });
    assert.equal(history.applications[0].resumeSnapshot.checksum, 'a'.repeat(64));
    assert.equal(history.applications[0].resumeId, resumeId);
  });

  test('appends recruiter status changes to application history and blocks invalid transitions', async () => {
    const notifications = [];
    const application = {
      _id: applicationId,
      jobId,
      companyId,
      studentId,
      status: 'applied',
      statusHistory: [{ status: 'applied' }],
    };
    const job = makeJob();
    const recruiter = { _id: recruiterId, role: 'recruiter' };
    const service = new JobApplicationService({
      now: () => fixedNow,
      Job: { findById: () => query(job) },
      Company: { findById: () => query({ _id: companyId, recruiters: [recruiterId] }) },
      notificationService: {
        async createNotification(notification) {
          notifications.push(notification);
        },
      },
      JobApplication: {
        findById: () => query(application),
        async findOneAndUpdate(filter, update) {
          if (filter.status !== application.status) return null;
          application.status = update.$set.status;
          application.statusHistory.push(update.$push.statusHistory);
          return application;
        },
      },
    });

    await service.updateApplicationStatus(applicationId, recruiter, 'under_review');
    await service.updateApplicationStatus(applicationId, recruiter, 'shortlisted');
    await service.updateApplicationStatus(applicationId, recruiter, 'selected');
    assert.deepEqual(application.statusHistory.map(({ status }) => status), ['applied', 'under_review', 'shortlisted', 'selected']);
    assert.deepEqual(notifications.map(({ type }) => type), [
      'application_update',
      'application_update',
      'application_update',
    ]);
    assert.equal(notifications[0].userId, studentId);
    assert.equal(notifications[0].dedupeKey, `application-status:${applicationId}:under_review`);
    await assert.rejects(
      service.updateApplicationStatus(applicationId, recruiter, 'under_review'),
      { code: 'INVALID_APPLICATION_TRANSITION', statusCode: 409 }
    );
  });

  test('supports draft creation, partial updates, publish, close, archive, and draft deletion', async () => {
    let job = null;
    let deletionCount = 0;
    const jobNotifications = [];
    const recruiter = { _id: recruiterId, role: 'recruiter' };
    const company = { _id: companyId, recruiters: [recruiterId] };
    let hasApplicationHistory = false;
    const service = new JobApplicationService({
      now: () => fixedNow,
      candidateMatchingService: {
        async refreshJob(value) {
          value.recommendationStatus = 'queued';
          return value;
        },
      },
      notificationService: {
        async notifyActiveStudents(notification) {
          jobNotifications.push(notification);
        },
      },
      Company: { findById: () => query(company) },
      JobApplication: { exists: async () => hasApplicationHistory },
      Job: {
        async create(values) {
          job = {
            _id: jobId,
            ...values,
            eligibilityCriteria: {
              minCgpa: 7,
              allowedBranches: ['CSE'],
              allowedBatches: [2026],
              maxActiveBacklogs: 0,
            },
            async save() { return this; },
          };
          return job;
        },
        findById: () => query(job),
        async findOneAndUpdate(filter, update) {
          const allowed = filter.status === 'draft'
            ? job.status === 'draft'
            : filter.status?.$in
              ? filter.status.$in.includes(job.status)
              : filter.status?.$ne
                ? job.status !== filter.status.$ne
                : false;
          if (!allowed) return null;
          Object.assign(job, update.$set);
          return job;
        },
        async findOneAndDelete(filter) {
          if (job.status !== 'draft' || job.applicationsCount !== 0) return null;
          deletionCount += 1;
          const deleted = job;
          job = null;
          return deleted;
        },
      },
    });

    const created = await service.createJob(recruiter, {
      companyId,
      title: 'Backend Engineer',
      description: 'Build and maintain reliable backend services for students.',
      jobType: 'full_time',
      location: 'Remote',
      requiredSkills: ['Node.js'],
      deadline: '2026-02-01T00:00:00.000Z',
    });
    assert.equal(created.status, 'draft');

    await service.updateJob(jobId, recruiter, { eligibilityCriteria: { minCgpa: 8 } });
    assert.equal(job.eligibilityCriteria.minCgpa, 8);
    assert.deepEqual(job.eligibilityCriteria.allowedBranches, ['CSE']);

    await service.publishJob(jobId, recruiter);
    assert.equal(job.status, 'published');
    assert.equal(job.recommendationStatus, 'queued');
    assert.equal(jobNotifications.length, 1);
    assert.equal(jobNotifications[0].type, 'job_alert');
    assert.equal(jobNotifications[0].dedupeKey, `job-published:${jobId}`);
    await service.closeJob(jobId, recruiter);
    assert.equal(job.status, 'closed');

    job.applicationsCount = 1;
    const archived = await service.deleteOrArchiveJob(jobId, recruiter);
    assert.equal(archived.deleted, false);
    assert.equal(archived.job.status, 'archived');
    assert.equal(deletionCount, 0);

    job = { _id: jobId, status: 'draft', applicationsCount: 0, companyId, recruiterId };
    const deleted = await service.deleteOrArchiveJob(jobId, recruiter);
    assert.equal(deleted.deleted, true);
    assert.equal(deletionCount, 1);

    job = { _id: jobId, status: 'draft', applicationsCount: 0, companyId, recruiterId };
    hasApplicationHistory = true;
    const historyPreserved = await service.deleteOrArchiveJob(jobId, recruiter);
    assert.equal(historyPreserved.deleted, false);
    assert.equal(historyPreserved.job.status, 'archived');
  });

  test('allows students to withdraw a pending application and records the status change', async () => {
    const application = {
      _id: applicationId,
      studentId,
      status: 'under_review',
      statusHistory: [{ status: 'applied' }, { status: 'under_review' }],
    };
    const service = new JobApplicationService({
      now: () => fixedNow,
      JobApplication: {
        async findOneAndUpdate(filter, update) {
          if (!filter.status.$in.includes(application.status)) return null;
          application.status = update.$set.status;
          application.statusHistory.push(update.$push.statusHistory);
          return application;
        },
        findOne: () => query(application),
      },
    });

    const withdrawn = await service.withdrawApplication(applicationId, { _id: studentId });
    assert.equal(withdrawn.status, 'withdrawn');
    assert.equal(withdrawn.statusHistory[withdrawn.statusHistory.length - 1].changedBy, studentId);
  });
});

describe('Job validators', () => {
  const validJob = {
    companyId,
    title: 'Backend Engineer',
    description: 'Build and maintain reliable backend services for students.',
    jobType: 'full_time',
    location: 'Remote',
    requiredSkills: ['Node.js'],
    deadline: '2026-02-01T00:00:00.000Z',
  };

  test('rejects invalid company IDs and inconsistent salary ranges', () => {
    assert.equal(validateCreateJob({ ...validJob, companyId: 'company' }).success, false);
    assert.equal(validateCreateJob({
      ...validJob,
      salaryRange: { min: 20, max: 10, currency: 'INR' },
    }).success, false);
  });

  test('applies complete eligibility defaults for new jobs', () => {
    const result = validateCreateJob(validJob);
    assert.equal(result.success, true);
    assert.deepEqual(result.data.eligibilityCriteria, {
      minCgpa: 0,
      allowedBranches: ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'OTHER'],
      allowedBatches: [],
      maxActiveBacklogs: 0,
    });
  });

  test('accepts partial eligibility updates without replacing omitted criteria', () => {
    const result = validateUpdateJob({ eligibilityCriteria: { minCgpa: 8 } });
    assert.equal(result.success, true);
    assert.deepEqual(result.data.eligibilityCriteria, { minCgpa: 8 });
  });

  test('allows coordinator job drafts to reference a drive instead of a client-supplied company', () => {
    const result = validateCreateJob({
      driveId: '888888888888888888888888',
      title: 'Backend Engineer',
      description: 'Build and maintain reliable backend services for students.',
      jobType: 'full_time',
      location: 'Remote',
      requiredSkills: ['Node.js'],
      deadline: '2026-02-01T00:00:00.000Z',
    });
    assert.equal(result.success, true);
  });
});

describe('Job workflow schemas', () => {
  test('supports part-time jobs, selection steps, withdrawn status, and resume snapshots', () => {
    const job = new Job({
      title: 'Part-time developer',
      companyId,
      recruiterId,
      description: 'Support the product team with backend development work.',
      jobType: 'part_time',
      location: 'Remote',
      requiredSkills: ['Node.js'],
      deadline: new Date('2026-02-01T00:00:00.000Z'),
      selectionProcess: ['Technical interview'],
    });
    const application = new JobApplication({
      jobId,
      studentId,
      companyId,
      resumeId,
      resumeSnapshot: {
        fileName: 'resume.pdf',
        fileUrl: 'https://storage.example/resume.pdf',
        fileSize: 1024,
        mimeType: 'application/pdf',
        checksum: 'a'.repeat(64),
      },
      status: 'withdrawn',
      statusHistory: [{ status: 'applied' }, { status: 'withdrawn' }],
    });

    assert.equal(job.validateSync(), undefined);
    assert.equal(application.validateSync(), undefined);
  });
});
