import {
  validateCreateJob,
  validateUpdateJob,
  validateSearchJobs,
  validateApplyToJob,
  validateApplicationStatus,
  validateListApplications,
} from '../validators/job.validator.js';
import { jobApplicationService } from '../services/jobApplication.service.js';

const validationError = (res, error, code, message) => res.status(400).json({
  success: false,
  error: {
    code,
    message,
    details: error.issues.map(({ path, message: issueMessage }) => ({
      path: path.join('.'),
      message: issueMessage,
    })),
  },
});

export const createJob = async (req, res, next) => {
  const parsed = validateCreateJob(req.body);
  if (!parsed.success) return validationError(res, parsed.error, 'INVALID_JOB', 'Job data is invalid.');
  try {
    const job = await jobApplicationService.createJob(req.user, parsed.data);
    return res.status(201).json({ success: true, data: { job } });
  } catch (error) {
    return next(error);
  }
};

export const listJobs = async (req, res, next) => {
  const parsed = validateSearchJobs(req.query);
  if (!parsed.success) return validationError(res, parsed.error, 'INVALID_JOB_QUERY', 'Job filters are invalid.');
  try {
    const result = await jobApplicationService.listJobs(req.user, parsed.data);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return next(error);
  }
};

export const getJob = async (req, res, next) => {
  try {
    const job = await jobApplicationService.getJob(req.params.id, req.user);
    return res.status(200).json({ success: true, data: { job } });
  } catch (error) {
    return next(error);
  }
};

export const updateJob = async (req, res, next) => {
  const parsed = validateUpdateJob(req.body);
  if (!parsed.success) return validationError(res, parsed.error, 'INVALID_JOB', 'Job update is invalid.');
  try {
    const job = await jobApplicationService.updateJob(req.params.id, req.user, parsed.data);
    return res.status(200).json({ success: true, data: { job } });
  } catch (error) {
    return next(error);
  }
};

export const publishJob = async (req, res, next) => {
  try {
    const job = await jobApplicationService.publishJob(req.params.id, req.user);
    return res.status(200).json({ success: true, data: { job } });
  } catch (error) {
    return next(error);
  }
};

export const closeJob = async (req, res, next) => {
  try {
    const job = await jobApplicationService.closeJob(req.params.id, req.user);
    return res.status(200).json({ success: true, data: { job } });
  } catch (error) {
    return next(error);
  }
};

export const deleteOrArchiveJob = async (req, res, next) => {
  try {
    const result = await jobApplicationService.deleteOrArchiveJob(req.params.id, req.user);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return next(error);
  }
};

export const applyToJob = async (req, res, next) => {
  const parsed = validateApplyToJob(req.body);
  if (!parsed.success) return validationError(res, parsed.error, 'INVALID_APPLICATION', 'Application data is invalid.');
  try {
    const application = await jobApplicationService.applyToJob(req.user, req.params.id, parsed.data.resumeId);
    return res.status(201).json({ success: true, data: { application } });
  } catch (error) {
    return next(error);
  }
};

export const listMyApplications = async (req, res, next) => {
  const parsed = validateListApplications(req.query);
  if (!parsed.success) return validationError(res, parsed.error, 'INVALID_APPLICATION_QUERY', 'Application filters are invalid.');
  try {
    const result = await jobApplicationService.listMyApplications(req.user, parsed.data);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return next(error);
  }
};

export const withdrawApplication = async (req, res, next) => {
  try {
    const application = await jobApplicationService.withdrawApplication(req.params.id, req.user);
    return res.status(200).json({ success: true, data: { application } });
  } catch (error) {
    return next(error);
  }
};

export const listApplicants = async (req, res, next) => {
  const parsed = validateListApplications(req.query);
  if (!parsed.success) return validationError(res, parsed.error, 'INVALID_APPLICATION_QUERY', 'Applicant filters are invalid.');
  try {
    const result = await jobApplicationService.listApplicants(req.params.id, req.user, parsed.data);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return next(error);
  }
};

export const updateApplicationStatus = async (req, res, next) => {
  const parsed = validateApplicationStatus(req.body);
  if (!parsed.success) return validationError(res, parsed.error, 'INVALID_APPLICATION_STATUS', 'Application status is invalid.');
  try {
    const application = await jobApplicationService.updateApplicationStatus(req.params.id, req.user, parsed.data.status);
    return res.status(200).json({ success: true, data: { application } });
  } catch (error) {
    return next(error);
  }
};
