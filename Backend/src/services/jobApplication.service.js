import mongoose from 'mongoose';
import { Company } from '../models/company.model.js';
import { Job } from '../models/job.model.js';
import { JobApplication } from '../models/jobApplication.model.js';
import { Resume } from '../models/resume.model.js';
import { StudentProfile } from '../models/studentProfile.model.js';
import { User } from '../models/user.model.js';
import { PlacementDrive } from '../models/placementDrive.model.js';
import { driveMatchesScope, studentScopeFilter } from '../utils/placementScope.js';
import ApiError from '../utils/apiError.js';
import candidateMatchingService from './candidateMatching.service.js';
import { createNotification, notifyActiveStudents } from './notification.service.js';

const managerRoles = new Set(['admin']);
const applicationTransitions = {
  applied: new Set(['under_review', 'shortlisted', 'rejected', 'selected']),
  under_review: new Set(['shortlisted', 'rejected', 'selected']),
  shortlisted: new Set(['rejected', 'selected']),
  rejected: new Set(),
  selected: new Set(),
  withdrawn: new Set(),
};

const idString = (value) => String(value?._id ?? value);

function assertObjectId(id, label) {
  if (!mongoose.isValidObjectId(id)) {
    throw ApiError.badRequest(`Invalid ${label} ID.`, 'INVALID_ID');
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function eligibleForJob(profile, job) {
  const criteria = job.eligibilityCriteria || {};
  const allowedBranches = criteria.allowedBranches || [];
  const allowedBatches = criteria.allowedBatches || [];
  return (
    (allowedBranches.length === 0 || allowedBranches.includes(profile.branch)) &&
    (allowedBatches.length === 0 || allowedBatches.includes(profile.batch)) &&
    Number(profile.cgpa || 0) >= Number(criteria.minCgpa || 0) &&
    Number(profile.academicHistory?.activeBacklogs || 0) <= Number(criteria.maxActiveBacklogs ?? 0)
  );
}

function assertStudentProfile(profile) {
  if (!profile) {
    throw ApiError.notFound('Student profile not found.', 'STUDENT_PROFILE_NOT_FOUND');
  }
  if (profile.verified !== 'verified') {
    throw ApiError.forbidden('A verified student profile is required for job eligibility checks.', 'STUDENT_PROFILE_UNVERIFIED');
  }
}

export class JobApplicationService {
  constructor(models = {}) {
    this.companyModel = models.Company || Company;
    this.jobModel = models.Job || Job;
    this.applicationModel = models.JobApplication || JobApplication;
    this.resumeModel = models.Resume || Resume;
    this.studentProfileModel = models.StudentProfile || StudentProfile;
    this.userModel = models.User || User;
    this.driveModel = models.PlacementDrive || PlacementDrive;
    this.candidateMatching = models.candidateMatchingService || candidateMatchingService;
    this.notificationService = models.notificationService || null;
    this.now = models.now || (() => new Date());
  }

  async assertCompanyAccess(companyId, user) {
    const company = await this.companyModel.findById(companyId).select('_id recruiters');
    if (!company) {
      throw ApiError.notFound('Company not found.', 'COMPANY_NOT_FOUND');
    }
    if (user.role === 'recruiter' && !(company.recruiters || []).some((recruiterId) => idString(recruiterId) === idString(user._id))) {
      throw ApiError.forbidden('You are not authorized to manage jobs for this company.', 'COMPANY_ACCESS_DENIED');
    }
    return company;
  }

  async assertJobAccess(job, user) {
    if (user.role === 'recruiter') {
      await this.assertCompanyAccess(job.companyId, user);
      return;
    }
    if (user.role === 'coordinator') {
      if (!job.driveId) {
        throw ApiError.forbidden('This job is not assigned to a placement drive in your scope.', 'COORDINATOR_SCOPE_DENIED');
      }
      await this.assertDriveAccess(job.driveId, user);
      return;
    }
    if (!managerRoles.has(user.role)) {
      throw ApiError.forbidden('You are not authorized to manage this job.', 'JOB_ACCESS_DENIED');
    }
  }

  async assertDriveAccess(driveId, user) {
    assertObjectId(driveId, 'placement drive');
    const drive = await this.driveModel.findById(driveId);
    if (!drive) throw ApiError.notFound('Placement drive not found.', 'PLACEMENT_DRIVE_NOT_FOUND');
    if (user.role !== 'admin' && !driveMatchesScope(user.coordinatorScopes, drive)) {
      throw ApiError.forbidden('This placement drive is outside your assigned scope.', 'COORDINATOR_SCOPE_DENIED');
    }
    return drive;
  }

  async listCoordinatorDriveIds(user) {
    const scopes = user.coordinatorScopes || [];
    if (!scopes.length) return [];
    const institutions = [...new Set(scopes.map(({ institution }) => String(institution || '').trim()).filter(Boolean))];
    if (!institutions.length) return [];
    const drives = await this.driveModel.find({
      institution: { $in: institutions.map((institution) => new RegExp(`^${institution.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')) },
    }).select('_id institution branches batches');
    return drives
      .filter((drive) => driveMatchesScope(scopes, drive))
      .map((drive) => drive._id);
  }

  async getVerifiedStudentProfile(studentId) {
    const profile = await this.studentProfileModel.findOne({ userId: studentId });
    assertStudentProfile(profile);
    return profile;
  }

  async createJob(user, input) {
    const deadline = new Date(input.deadline);
    if (deadline <= this.now()) {
      throw ApiError.badRequest('Application deadline must be in the future.', 'INVALID_DEADLINE');
    }
    let companyId = input.companyId;
    let driveId = null;
    let eligibilityCriteria = input.eligibilityCriteria;
    if (user.role === 'recruiter') {
      if (!companyId) throw ApiError.badRequest('A company is required to create a job.', 'COMPANY_REQUIRED');
      await this.assertCompanyAccess(companyId, user);
    } else if (user.role === 'coordinator') {
      if (!input.driveId) throw ApiError.badRequest('A placement drive is required to create a coordinator-managed job.', 'PLACEMENT_DRIVE_REQUIRED');
      const drive = await this.assertDriveAccess(input.driveId, user);
      driveId = drive._id;
      companyId = drive.companyId;
      eligibilityCriteria = drive.eligibilityCriteria;
    } else if (!managerRoles.has(user.role)) {
      throw ApiError.forbidden('You are not authorized to create jobs.', 'JOB_ACCESS_DENIED');
    }
    return this.jobModel.create({
      ...input,
      companyId,
      driveId,
      eligibilityCriteria,
      deadline,
      recruiterId: user._id,
      status: 'draft',
      applicationsCount: 0,
    });
  }

  async updateJob(jobId, user, input) {
    assertObjectId(jobId, 'job');
    const job = await this.jobModel.findById(jobId);
    if (!job) throw ApiError.notFound('Job not found.', 'JOB_NOT_FOUND');
    await this.assertJobAccess(job, user);

    if (input.deadline && new Date(input.deadline) <= this.now()) {
      throw ApiError.badRequest('Application deadline must be in the future.', 'INVALID_DEADLINE');
    }
    const updates = {
      ...input,
      ...(input.deadline ? { deadline: new Date(input.deadline) } : {}),
    };
    if (input.eligibilityCriteria) {
      const currentCriteria = job.eligibilityCriteria?.toObject?.() || job.eligibilityCriteria || {};
      updates.eligibilityCriteria = { ...currentCriteria, ...input.eligibilityCriteria };
    }
    if (input.salaryRange && job.salaryRange) {
      const currentSalary = job.salaryRange?.toObject?.() || job.salaryRange;
      updates.salaryRange = { ...currentSalary, ...input.salaryRange };
      if (updates.salaryRange.min !== undefined && updates.salaryRange.max !== undefined
        && updates.salaryRange.min > updates.salaryRange.max) {
        throw ApiError.badRequest('Salary minimum cannot exceed the maximum.', 'INVALID_SALARY_RANGE');
      }
    }
    Object.assign(job, updates);
    await job.save();
    if (job.status === 'published'
      && ['title', 'description', 'requiredSkills', 'optionalSkills', 'eligibilityCriteria']
        .some((field) => Object.prototype.hasOwnProperty.call(input, field))) {
      await this.candidateMatching.refreshJob(job);
    }
    return job;
  }

  async publishJob(jobId, user) {
    assertObjectId(jobId, 'job');
    const job = await this.jobModel.findById(jobId);
    if (!job) throw ApiError.notFound('Job not found.', 'JOB_NOT_FOUND');
    await this.assertJobAccess(job, user);
    if (job.status === 'published') return job;
    if (job.status !== 'draft') {
      throw new ApiError(409, 'Only draft jobs can be published.', 'JOB_NOT_PUBLISHABLE');
    }
    if (job.deadline <= this.now()) {
      throw ApiError.badRequest('Application deadline must be in the future.', 'INVALID_DEADLINE');
    }

    const published = await this.jobModel.findOneAndUpdate(
      { _id: jobId, status: 'draft', deadline: { $gt: this.now() } },
      { $set: { status: 'published' } },
      { new: true, runValidators: true }
    );
    if (published) {
      await this.candidateMatching.refreshJob(published);
      published.recommendationStatus = 'queued';
      if (this.notificationService) {
        try {
          await this.notificationService.notifyActiveStudents({
            title: 'New job opportunity',
            message: `${published.title} is now accepting applications.`,
            type: 'job_alert',
            link: `/jobs/${published._id}`,
            dedupeKey: `job-published:${published._id}`,
          }, { userModel: this.userModel });
        } catch (error) {
          console.error(`Job announcement failed for ${published._id}:`, error);
        }
      }
      return published;
    }
    throw new ApiError(409, 'Job status changed before it could be published.', 'JOB_STATE_CHANGED');
  }

  async closeJob(jobId, user) {
    assertObjectId(jobId, 'job');
    const job = await this.jobModel.findById(jobId);
    if (!job) throw ApiError.notFound('Job not found.', 'JOB_NOT_FOUND');
    await this.assertJobAccess(job, user);
    if (job.status === 'closed') return job;
    if (!['draft', 'published'].includes(job.status)) {
      throw new ApiError(409, 'Only draft or published jobs can be closed.', 'JOB_NOT_CLOSABLE');
    }
    const closedAt = this.now();
    const closedJob = await this.jobModel.findOneAndUpdate(
      { _id: jobId, status: { $in: ['draft', 'published'] } },
      { $set: { status: 'closed', closedAt } },
      { new: true, runValidators: true }
    );
    if (closedJob) return closedJob;
    throw new ApiError(409, 'Job status changed before it could be closed.', 'JOB_STATE_CHANGED');
  }

  async deleteOrArchiveJob(jobId, user) {
    assertObjectId(jobId, 'job');
    const job = await this.jobModel.findById(jobId);
    if (!job) throw ApiError.notFound('Job not found.', 'JOB_NOT_FOUND');
    await this.assertJobAccess(job, user);

    if (job.status === 'archived') return { deleted: false, job };
    const hasApplicationHistory = await this.applicationModel.exists({ jobId });
    if (job.status === 'draft' && job.applicationsCount === 0 && !hasApplicationHistory) {
      const deletedJob = await this.jobModel.findOneAndDelete({
        _id: jobId,
        status: 'draft',
        applicationsCount: 0,
      });
      if (deletedJob) return { deleted: true, job: deletedJob };
      throw new ApiError(409, 'Job changed before it could be deleted.', 'JOB_STATE_CHANGED');
    }

    const archivedAt = this.now();
    const archivedJob = await this.jobModel.findOneAndUpdate(
      { _id: jobId, status: { $ne: 'archived' } },
      { $set: { status: 'archived', archivedAt } },
      { new: true, runValidators: true }
    );
    if (archivedJob) return { deleted: false, job: archivedJob };
    throw new ApiError(409, 'Job changed before it could be archived.', 'JOB_STATE_CHANGED');
  }

  async listJobs(user, filters) {
    const clauses = [];
    let companyIds = [];
    if (user.role === 'recruiter') {
      const companies = await this.companyModel.find({ recruiters: user._id }).select('_id');
      companyIds = companies.map((company) => company._id);
      clauses.push({ companyId: { $in: companyIds } });
    } else if (user.role === 'coordinator') {
      const driveIds = await this.listCoordinatorDriveIds(user);
      clauses.push({ driveId: { $in: driveIds } });
    }
    if (filters.companyId) {
      clauses.push({ companyId: filters.companyId });
    }

    let profile = null;
    if (user.role === 'student') {
      profile = await this.getVerifiedStudentProfile(user._id);
      clauses.push({ status: 'published' }, { deadline: { $gt: this.now() } });
      clauses.push(
        {
          $or: [
            { 'eligibilityCriteria.allowedBranches': profile.branch },
            { 'eligibilityCriteria.allowedBranches': { $size: 0 } },
            { 'eligibilityCriteria.allowedBranches': { $exists: false } },
          ],
        },
        {
          $or: [
            { 'eligibilityCriteria.allowedBatches': profile.batch },
            { 'eligibilityCriteria.allowedBatches': { $size: 0 } },
            { 'eligibilityCriteria.allowedBatches': { $exists: false } },
          ],
        },
        {
          $or: [
            { 'eligibilityCriteria.minCgpa': { $lte: Number(profile.cgpa || 0) } },
            { 'eligibilityCriteria.minCgpa': { $exists: false } },
          ],
        },
        {
          $or: [
            { 'eligibilityCriteria.maxActiveBacklogs': { $gte: Number(profile.academicHistory?.activeBacklogs || 0) } },
            ...(Number(profile.academicHistory?.activeBacklogs || 0) === 0
              ? [{ 'eligibilityCriteria.maxActiveBacklogs': { $exists: false } }]
              : []),
          ],
        }
      );
    } else if (filters.status) {
      clauses.push({ status: filters.status });
    }

    if (filters.jobType) clauses.push({ jobType: filters.jobType });
    if (filters.workplaceType) clauses.push({ workplaceType: filters.workplaceType });
    if (filters.location) clauses.push({ location: new RegExp(escapeRegex(filters.location), 'i') });
    if (filters.skill) clauses.push({ requiredSkills: new RegExp(escapeRegex(filters.skill), 'i') });
    if (filters.minCgpa !== undefined && user.role !== 'student') {
      clauses.push({
        $or: [
          { 'eligibilityCriteria.minCgpa': { $lte: filters.minCgpa } },
          { 'eligibilityCriteria.minCgpa': { $exists: false } },
        ],
      });
    }
    if (filters.branch && user.role !== 'student') {
      clauses.push({
        $or: [
          { 'eligibilityCriteria.allowedBranches': filters.branch },
          { 'eligibilityCriteria.allowedBranches': { $size: 0 } },
          { 'eligibilityCriteria.allowedBranches': { $exists: false } },
        ],
      });
    }
    if (filters.batch && user.role !== 'student') {
      clauses.push({
        $or: [
          { 'eligibilityCriteria.allowedBatches': filters.batch },
          { 'eligibilityCriteria.allowedBatches': { $size: 0 } },
          { 'eligibilityCriteria.allowedBatches': { $exists: false } },
        ],
      });
    }
    if (filters.search) {
      const searchRegex = new RegExp(escapeRegex(filters.search), 'i');
      const matchingCompanies = await this.companyModel.find({ name: searchRegex }).select('_id');
      clauses.push({
        $or: [
          { title: searchRegex },
          { description: searchRegex },
          { requiredSkills: searchRegex },
          { companyId: { $in: matchingCompanies.map((company) => company._id) } },
        ],
      });
    }

    const filter = clauses.length ? { $and: clauses } : {};
    const skip = (filters.page - 1) * filters.limit;
    const sort = user.role === 'student' ? { deadline: 1 } : { updatedAt: -1 };
    const [jobs, total] = await Promise.all([
      this.jobModel.find(filter)
        .populate('companyId', 'name logoUrl industry headquarters')
        .sort(sort)
        .skip(skip)
        .limit(filters.limit)
        .lean(),
      this.jobModel.countDocuments(filter),
    ]);

    return {
      jobs,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        pages: Math.ceil(total / filters.limit),
      },
    };
  }

  async getJob(jobId, user) {
    assertObjectId(jobId, 'job');
    const job = await this.jobModel.findById(jobId)
      .populate('companyId', 'name logoUrl industry headquarters');
    if (!job) throw ApiError.notFound('Job not found.', 'JOB_NOT_FOUND');
    if (user.role === 'student') {
      if (job.status !== 'published' || job.deadline <= this.now()) {
        throw ApiError.notFound('Job not found.', 'JOB_NOT_FOUND');
      }
      const profile = await this.getVerifiedStudentProfile(user._id);
      if (!eligibleForJob(profile, job)) {
        throw ApiError.forbidden('You do not meet this job’s eligibility criteria.', 'JOB_NOT_ELIGIBLE');
      }
    } else {
      await this.assertJobAccess(job, user);
    }
    return job;
  }

  async applyToJob(student, jobId, resumeId) {
    assertObjectId(jobId, 'job');
    assertObjectId(resumeId, 'resume');
    const activeStudent = await this.userModel.findOne({ _id: student._id, role: 'student', isActive: true }).select('_id');
    if (!activeStudent) {
      throw ApiError.forbidden('An active student account is required to apply.', 'STUDENT_ACCOUNT_INACTIVE');
    }
    const profile = await this.getVerifiedStudentProfile(student._id);
    const job = await this.jobModel.findOne({
      _id: jobId,
      status: 'published',
      deadline: { $gt: this.now() },
    });
    if (!job) {
      const existingJob = await this.jobModel.findById(jobId).select('_id status deadline');
      if (!existingJob) throw ApiError.notFound('Job not found.', 'JOB_NOT_FOUND');
      if (existingJob.status !== 'published') {
        throw ApiError.conflict('This job is no longer accepting applications.', 'JOB_CLOSED');
      }
      throw ApiError.conflict('The application deadline has passed.', 'JOB_DEADLINE_PASSED');
    }
    if (!eligibleForJob(profile, job)) {
      throw ApiError.forbidden('You do not meet this job’s eligibility criteria.', 'JOB_NOT_ELIGIBLE');
    }

    const resume = await this.resumeModel.findOne({
      _id: resumeId,
      studentId: student._id,
      isActive: true,
      parsingStatus: 'completed',
      confirmedAt: { $ne: null },
    }).select('fileName fileUrl fileSize mimeType checksum');
    if (!resume) {
      const resumeExists = await this.resumeModel.exists({ _id: resumeId });
      if (resumeExists) {
        throw ApiError.forbidden('The selected resume is not authorized or is not ready for use.', 'RESUME_NOT_AUTHORIZED');
      }
      throw ApiError.notFound('Selected resume not found.', 'RESUME_NOT_FOUND');
    }

    const existingApplication = await this.applicationModel.findOne({ jobId, studentId: student._id }).select('_id');
    if (existingApplication) {
      throw ApiError.conflict('You have already applied to this job.', 'DUPLICATE_APPLICATION');
    }

    const reservedJob = await this.jobModel.findOneAndUpdate(
      { _id: jobId, status: 'published', deadline: { $gt: this.now() } },
      { $inc: { applicationsCount: 1 } },
      { new: true }
    );
    if (!reservedJob) {
      const currentJob = await this.jobModel.findById(jobId).select('_id status deadline');
      if (!currentJob) throw ApiError.notFound('Job not found.', 'JOB_NOT_FOUND');
      if (currentJob.status !== 'published') {
        throw ApiError.conflict('This job is no longer accepting applications.', 'JOB_CLOSED');
      }
      throw ApiError.conflict('The application deadline has passed.', 'JOB_DEADLINE_PASSED');
    }
    if (!eligibleForJob(profile, reservedJob)) {
      await this.jobModel.updateOne({ _id: jobId }, { $inc: { applicationsCount: -1 } });
      throw ApiError.forbidden('You do not meet this job’s eligibility criteria.', 'JOB_NOT_ELIGIBLE');
    }

    try {
      return await this.applicationModel.create({
        jobId,
        studentId: student._id,
        companyId: reservedJob.companyId,
        resumeId,
        resumeSnapshot: {
          fileName: resume.fileName,
          fileUrl: resume.fileUrl,
          fileSize: resume.fileSize,
          mimeType: resume.mimeType,
          checksum: resume.checksum,
          capturedAt: this.now(),
        },
        status: 'applied',
        statusHistory: [{ status: 'applied', changedAt: this.now(), changedBy: student._id }],
      });
    } catch (error) {
      await this.jobModel.updateOne({ _id: jobId }, { $inc: { applicationsCount: -1 } });
      if (error.code === 11000) {
        throw ApiError.conflict('You have already applied to this job.', 'DUPLICATE_APPLICATION');
      }
      throw error;
    }
  }

  async listMyApplications(student, filters) {
    const filter = { studentId: student._id };
    if (filters.status) filter.status = filters.status;
    const skip = (filters.page - 1) * filters.limit;
    const [applications, total] = await Promise.all([
      this.applicationModel.find(filter)
        .populate({ path: 'jobId', select: 'title companyId jobType location workplaceType deadline status' })
        .populate({ path: 'companyId', select: 'name logoUrl' })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(filters.limit)
        .lean(),
      this.applicationModel.countDocuments(filter),
    ]);
    return {
      applications,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        pages: Math.ceil(total / filters.limit),
      },
    };
  }

  async withdrawApplication(applicationId, student) {
    assertObjectId(applicationId, 'application');
    const application = await this.applicationModel.findOneAndUpdate(
      { _id: applicationId, studentId: student._id, status: { $in: ['applied', 'under_review'] } },
      {
        $set: { status: 'withdrawn' },
        $push: { statusHistory: { status: 'withdrawn', changedAt: this.now(), changedBy: student._id } },
      },
      { new: true, runValidators: true }
    );
    if (application) return application;
    const ownApplication = await this.applicationModel.findOne({ _id: applicationId, studentId: student._id }).select('_id status');
    if (!ownApplication) throw ApiError.notFound('Application not found.', 'APPLICATION_NOT_FOUND');
    throw new ApiError(409, 'This application can no longer be withdrawn.', 'APPLICATION_NOT_WITHDRAWABLE');
  }

  async listApplicants(jobId, user, filters) {
    assertObjectId(jobId, 'job');
    const job = await this.jobModel.findById(jobId);
    if (!job) throw ApiError.notFound('Job not found.', 'JOB_NOT_FOUND');
    await this.assertJobAccess(job, user);
    const filter = { jobId, companyId: job.companyId };
    if (user.role === 'coordinator') {
      const scopedProfiles = await this.studentProfileModel.find(studentScopeFilter(user.coordinatorScopes))
        .select('userId')
        .lean();
      filter.studentId = { $in: scopedProfiles.map(({ userId }) => userId) };
    }
    if (filters.status) filter.status = filters.status;
    const skip = (filters.page - 1) * filters.limit;
    const [applications, total] = await Promise.all([
      this.applicationModel.find(filter)
        .populate({ path: 'studentId', select: 'name email avatarUrl' })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(filters.limit)
        .lean(),
      this.applicationModel.countDocuments(filter),
    ]);
    const studentIds = applications.map((application) => application.studentId?._id).filter(Boolean);
    const profiles = await this.studentProfileModel.find({ userId: { $in: studentIds } })
      .select('userId branch batch cgpa verified skills education projects internships workExperience certifications achievements');
    const profileMap = new Map(profiles.map((profile) => [idString(profile.userId), profile]));
    const applicants = applications.map((application) => ({
      ...application,
      studentProfile: profileMap.get(idString(application.studentId?._id)) || null,
    }));
    return {
      applicants,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        pages: Math.ceil(total / filters.limit),
      },
    };
  }

  async updateApplicationStatus(applicationId, user, status) {
    assertObjectId(applicationId, 'application');
    const application = await this.applicationModel.findById(applicationId);
    if (!application) throw ApiError.notFound('Application not found.', 'APPLICATION_NOT_FOUND');
    const job = await this.jobModel.findById(application.jobId);
    if (!job || idString(job.companyId) !== idString(application.companyId)) {
      throw ApiError.notFound('Application not found.', 'APPLICATION_NOT_FOUND');
    }
    await this.assertJobAccess(job, user);
    if (!applicationTransitions[application.status]?.has(status)) {
      throw new ApiError(409, `Cannot change application status from ${application.status} to ${status}.`, 'INVALID_APPLICATION_TRANSITION');
    }
    const updatedApplication = await this.applicationModel.findOneAndUpdate(
      {
        _id: applicationId,
        jobId: job._id,
        companyId: job.companyId,
        status: application.status,
      },
      {
        $set: { status },
        $push: { statusHistory: { status, changedAt: this.now(), changedBy: user._id } },
      },
      { new: true, runValidators: true }
    );
    if (!updatedApplication) {
      throw new ApiError(409, 'Application status changed before this update could be saved.', 'APPLICATION_STATE_CHANGED');
    }
    if (this.notificationService) {
      try {
        await this.notificationService.createNotification({
          userId: updatedApplication.studentId,
          title: 'Application status updated',
          message: `Your application for ${job.title} is now ${status.replaceAll('_', ' ')}.`,
          type: 'application_update',
          link: '/applications/me',
          dedupeKey: `application-status:${updatedApplication._id}:${status}`,
        });
      } catch (error) {
        console.error(`Application status notification failed for ${updatedApplication._id}:`, error);
      }
    }
    return updatedApplication;
  }
}

export const jobApplicationService = new JobApplicationService({
  notificationService: { createNotification, notifyActiveStudents },
});
