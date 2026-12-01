import mongoose from 'mongoose';
import StudentProfile from '../models/studentProfile.model.js';
import Resume from '../models/resume.model.js';
import JobApplication from '../models/jobApplication.model.js';
import Job from '../models/job.model.js';
import Company from '../models/company.model.js';
import storageService from '../services/storage.service.js';
import { validateResumeFile } from '../utils/fileValidator.js';
import {
  validateStudentProfileInput,
  validateVerifyStudentInput,
} from '../validators/student.validator.js';
import {
  studentInstitutionSchema,
  studentPlacementStatusSchema,
} from '../validators/recruitment.validator.js';
import { scopeMatchesStudent, studentScopeFilter } from '../utils/placementScope.js';
import { jobApplicationService } from '../services/jobApplication.service.js';
import ApiError from '../utils/apiError.js';
import candidateMatchingService from '../services/candidateMatching.service.js';

const invalidateCandidateRecommendations = () => candidateMatchingService.invalidateAllPublishedJobs()
  .catch((error) => console.error('Candidate recommendation invalidation failed:', error.code || error.message));

const hasStudentAccess = async (profile, user) => {
  if (user.role === 'admin') return true;
  if (user.role === 'student') return String(profile.userId) === String(user._id);
  if (user.role === 'coordinator') return scopeMatchesStudent(user.coordinatorScopes, profile);
  if (user.role === 'recruiter') {
    const companies = await Company.find({ recruiters: user._id }).select('_id');
    const companyIds = companies.map(({ _id }) => _id);
    if (!companyIds.length) return false;
    const jobs = await Job.find({ companyId: { $in: companyIds } }).select('_id');
    return jobs.length > 0
      && Boolean(await JobApplication.exists({ studentId: profile.userId, jobId: { $in: jobs.map(({ _id }) => _id) } }));
  }
  return false;
};

const scopeDenied = (res) => res.status(403).json({
  success: false,
  error: {
    code: 'STUDENT_SCOPE_DENIED',
    message: 'You are not authorized to access this student.',
  },
});

/**
 * Get current authenticated student's profile.
 * GET /api/v1/students/me
 */
export const getMyProfile = async (req, res, next) => {
  try {
    const profile = await StudentProfile.findOne({ userId: req.user._id })
      .populate('userId', 'name email role avatarUrl isEmailVerified')
      .populate('currentResumeId', 'fileName fileUrl fileSize mimeType checksum uploadDate isActive');

    if (!profile) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'PROFILE_NOT_FOUND',
          message: 'Student profile not found. Please create or update your profile.',
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: { profile },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Create or update current authenticated student's profile.
 * PUT /api/v1/students/me
 */
export const upsertMyProfile = async (req, res, next) => {
  try {
    const validation = validateStudentProfileInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: {
          code: validation.code,
          message: validation.message,
        },
      });
    }

    const defaults = {
      branch: 'CSE',
      batch: new Date().getFullYear() + 1,
    };

    const updatePayload = {
      $set: {
        ...validation.sanitized,
      },
      $setOnInsert: {
        userId: req.user._id,
        branch: validation.sanitized.branch || defaults.branch,
        batch: validation.sanitized.batch || defaults.batch,
      },
    };

    const profile = await StudentProfile.findOneAndUpdate(
      { userId: req.user._id },
      updatePayload,
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    )
      .populate('userId', 'name email role avatarUrl isEmailVerified')
      .populate('currentResumeId', 'fileName fileUrl fileSize mimeType checksum uploadDate isActive');

    await invalidateCandidateRecommendations();
    return res.status(200).json({
      success: true,
      message: 'Student profile updated successfully',
      data: { profile },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Upload or replace current student's resume on ImageKit Cloud Storage.
 * POST /api/v1/students/me/resume
 */
export const uploadResume = async (req, res, next) => {
  let uploadedCloudFile = null;

  try {
    // 1. Validate file presence, format, magic bytes, size and structural integrity
    const validation = validateResumeFile(req.file);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: validation.error,
      });
    }

    // 2. Ensure student profile exists
    let profile = await StudentProfile.findOne({ userId: req.user._id });
    if (!profile) {
      profile = await StudentProfile.create({
        userId: req.user._id,
        branch: 'CSE',
        batch: new Date().getFullYear() + 1,
      });
    }

    // 3. Upload file to ImageKit cloud storage
    try {
      uploadedCloudFile = await storageService.uploadResume(
        req.user._id,
        req.file.buffer,
        req.file.originalname
      );
    } catch (storageErr) {
      const isConfigError = storageErr.code === 'IMAGEKIT_NOT_CONFIGURED';
      return res.status(isConfigError ? 503 : 500).json({
        success: false,
        error: {
          code: isConfigError ? 'IMAGEKIT_NOT_CONFIGURED' : 'STORAGE_FAILURE',
          message: isConfigError
            ? 'ImageKit cloud storage is not configured. Please set IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, and IMAGEKIT_URL_ENDPOINT in .env'
            : (storageErr.message || 'Failed to upload resume to cloud storage.'),
        },
      });
    }

    // 4. Check for previous active resume
    const previousResume = await Resume.findOne({
      studentId: req.user._id,
      isActive: true,
    });

    // 5. Create new Resume document in MongoDB with ImageKit file link
    const newResume = await Resume.create({
      studentId: req.user._id,
      fileName: req.file.originalname,
      fileUrl: uploadedCloudFile.fileUrl,
      fileId: uploadedCloudFile.fileId,
      storedFileName: uploadedCloudFile.storedFileName,
      fileSize: uploadedCloudFile.fileSize,
      mimeType: req.file.mimetype || 'application/pdf',
      checksum: uploadedCloudFile.checksum,
      storageProvider: 'imagekit',
      isActive: true,
    });

    // 6. Update student profile reference
    profile.currentResumeId = newResume._id;
    await profile.save();

    // 7. Deactivate previous resume and remove previous file from ImageKit
    if (previousResume) {
      previousResume.isActive = false;
      await previousResume.save();
      if (previousResume.fileId) {
        await storageService.deleteResume(previousResume.fileId);
      }
    }

    await invalidateCandidateRecommendations();
    return res.status(201).json({
      success: true,
      message: previousResume
        ? 'Resume replaced successfully'
        : 'Resume uploaded successfully',
      data: {
        resume: {
          id: newResume._id,
          fileName: newResume.fileName,
          fileUrl: newResume.fileUrl,
          fileSize: newResume.fileSize,
          mimeType: newResume.mimeType,
          checksum: newResume.checksum,
          uploadDate: newResume.uploadDate,
          isActive: newResume.isActive,
        },
      },
    });
  } catch (err) {
    // Rollback: if cloud file was uploaded but DB write failed, clean up orphaned file on ImageKit
    if (uploadedCloudFile && uploadedCloudFile.fileId) {
      await storageService.deleteResume(uploadedCloudFile.fileId);
    }
    next(err);
  }
};

/**
 * Get current student's active resume metadata and cloud link.
 * GET /api/v1/students/me/resume
 */
export const getMyResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({
      studentId: req.user._id,
      isActive: true,
    });

    if (!resume) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'RESUME_NOT_FOUND',
          message: 'No active resume found for this account.',
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        resume: {
          id: resume._id,
          fileName: resume.fileName,
          fileUrl: resume.fileUrl,
          fileSize: resume.fileSize,
          mimeType: resume.mimeType,
          checksum: resume.checksum,
          uploadDate: resume.uploadDate,
          isActive: resume.isActive,
          parsingStatus: resume.parsingStatus,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Download / access current authenticated student's active resume.
 * Redirects to the ImageKit CDN URL.
 * GET /api/v1/students/me/resume/download
 */
export const downloadMyResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({
      studentId: req.user._id,
      isActive: true,
    });

    if (!resume) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'RESUME_NOT_FOUND',
          message: 'No active resume found to download.',
        },
      });
    }

    if (!resume.fileUrl) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'RESUME_URL_MISSING',
          message: 'Resume link not found.',
        },
      });
    }

    return res.redirect(resume.fileUrl);
  } catch (err) {
    next(err);
  }
};

/**
 * Delete current student's active resume from ImageKit and MongoDB.
 * DELETE /api/v1/students/me/resume
 */
export const deleteMyResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({
      studentId: req.user._id,
      isActive: true,
    });

    if (!resume) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'RESUME_NOT_FOUND',
          message: 'No active resume found to delete.',
        },
      });
    }

    const hasSubmittedApplications = await JobApplication.exists({ resumeId: resume._id });
    if (hasSubmittedApplications) {
      await Resume.updateOne(
        { _id: resume._id, studentId: req.user._id },
        { $set: { isActive: false } }
      );
      await StudentProfile.updateOne(
        { userId: req.user._id, currentResumeId: resume._id },
        { $set: { currentResumeId: null } }
      );
      await invalidateCandidateRecommendations();
      return res.status(200).json({
        success: true,
        message: 'Resume removed from your active profile and retained for submitted applications.',
      });
    }

    // Delete file from ImageKit cloud storage
    if (resume.fileId) {
      await storageService.deleteResume(resume.fileId);
    }

    // Delete record from DB
    await Resume.deleteOne({ _id: resume._id });

    // Unset currentResumeId on profile
    await StudentProfile.updateOne(
      { userId: req.user._id },
      { $set: { currentResumeId: null } }
    );

    await invalidateCandidateRecommendations();
    return res.status(200).json({
      success: true,
      message: 'Resume deleted successfully',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * List students with filtering and pagination (Coordinators and Admins).
 * GET /api/v1/students
 */
export const listStudents = async (req, res, next) => {
  try {
    const {
      branch,
      batch,
      verified,
      targetRole,
      skill,
      placementStatus,
      page = 1,
      limit = 10,
    } = req.query;

    const filter = {};
    if (req.user.role === 'coordinator') {
      Object.assign(filter, studentScopeFilter(req.user.coordinatorScopes));
    }

    if (branch) filter.branch = String(branch).toUpperCase();
    if (batch) filter.batch = Number(batch);
    if (verified) filter.verified = String(verified).toLowerCase();
    if (targetRole) filter.targetRole = new RegExp(String(targetRole).trim(), 'i');
    if (placementStatus) filter.placementStatus = String(placementStatus).toLowerCase();
    if (skill) filter['skills.name'] = new RegExp(String(skill).trim(), 'i');

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [students, totalCount] = await Promise.all([
      StudentProfile.find(filter)
        .populate('userId', 'name email role avatarUrl isEmailVerified')
        .populate('currentResumeId', 'fileName fileUrl fileSize uploadDate isActive')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      StudentProfile.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        students,
        pagination: {
          totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
          currentPage: pageNum,
          limit: limitNum,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get student profile by user ID or profile ID.
 * Authorized for: Student self-access, Coordinator, Recruiter, Admin.
 * GET /api/v1/students/:id
 */
export const getStudentById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (req.user.role === 'student' && id !== String(req.user._id)) {
      const ownProfile = await StudentProfile.findOne({ userId: req.user._id });
      if (!ownProfile || String(ownProfile._id) !== id) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Access denied: Students can only view their own profile.',
          },
        });
      }
    }

    const query = mongoose.Types.ObjectId.isValid(id)
      ? { $or: [{ userId: id }, { _id: id }] }
      : { enrollmentNumber: id.toUpperCase() };

    const profile = await StudentProfile.findOne(query)
      .populate('userId', 'name email role avatarUrl isEmailVerified')
      .populate('currentResumeId', 'fileName fileUrl fileSize mimeType checksum uploadDate isActive');

    if (!profile) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'PROFILE_NOT_FOUND',
          message: 'Student profile not found.',
        },
      });
    }

    if (!(await hasStudentAccess(profile, req.user))) return scopeDenied(res);

    return res.status(200).json({
      success: true,
      data: { profile },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Download student resume by student user ID, profile ID, or resume ID.
 * Authorized for: Student self-access, Coordinator, Recruiter, Admin.
 * Redirects to the ImageKit CDN URL.
 * GET /api/v1/students/:id/resume/download
 */
export const downloadStudentResumeById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_ID',
          message: 'Invalid ID parameter provided.',
        },
      });
    }

    // Try finding resume directly by studentId, _id, or through StudentProfile
    let resume = await Resume.findOne({
      $or: [{ studentId: id }, { _id: id }],
      isActive: true,
    });

    if (!resume) {
      const profile = await StudentProfile.findById(id);
      if (profile && profile.currentResumeId) {
        resume = await Resume.findById(profile.currentResumeId);
      }
    }

    if (!resume || !resume.isActive) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'RESUME_NOT_FOUND',
          message: 'No active resume found for this student.',
        },
      });
    }

    if (req.user.role === 'student' && String(resume.studentId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Access denied: Students can only download their own resume.',
        },
      });
    }
    const studentProfile = await StudentProfile.findOne({ userId: resume.studentId });
    if (!studentProfile || !(await hasStudentAccess(studentProfile, req.user))) return scopeDenied(res);

    if (!resume.fileUrl) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'RESUME_URL_MISSING',
          message: 'Resume link not found.',
        },
      });
    }

    return res.redirect(resume.fileUrl);
  } catch (err) {
    next(err);
  }
};

/**
 * Verify or reject student profile.
 * Authorized for: Placement Coordinator, Admin.
 * PATCH /api/v1/students/:id/verify
 */
export const verifyStudentProfile = async (req, res, next) => {
  try {
    const { id } = req.params;

    const validation = validateVerifyStudentInput(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        error: {
          code: validation.code,
          message: validation.message,
        },
      });
    }

    const query = mongoose.Types.ObjectId.isValid(id)
      ? { $or: [{ userId: id }, { _id: id }] }
      : { enrollmentNumber: id.toUpperCase() };

    const profile = await StudentProfile.findOne(query);

    if (!profile) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'PROFILE_NOT_FOUND',
          message: 'Student profile not found.',
        },
      });
    }

    if (req.user.role === 'coordinator' && !(await hasStudentAccess(profile, req.user))) {
      return scopeDenied(res);
    }

    profile.verified = validation.status;
    profile.verifiedBy = req.user._id;
    profile.verifiedAt = new Date();
    await profile.save();
    await invalidateCandidateRecommendations();

    return res.status(200).json({
      success: true,
      message: `Student profile ${validation.status} successfully`,
      data: {
        profileId: profile._id,
        userId: profile.userId,
        verified: profile.verified,
        verifiedBy: profile.verifiedBy,
        verifiedAt: profile.verifiedAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const assignStudentInstitution = async (req, res, next) => {
  const parsed = studentInstitutionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_INSTITUTION', message: 'A valid institution is required.' },
    });
  }
  try {
    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { $or: [{ userId: req.params.id }, { _id: req.params.id }] }
      : { enrollmentNumber: String(req.params.id).toUpperCase() };
    const profile = await StudentProfile.findOneAndUpdate(
      query,
      { $set: { institution: parsed.data.institution } },
      { new: true, runValidators: true }
    );
    if (!profile) {
      return res.status(404).json({
        success: false,
        error: { code: 'PROFILE_NOT_FOUND', message: 'Student profile not found.' },
      });
    }
    return res.status(200).json({ success: true, data: { profile } });
  } catch (error) {
    return next(error);
  }
};

export const updatePlacementStatus = async (req, res, next) => {
  const parsed = studentPlacementStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_PLACEMENT_STATUS', message: 'A valid placement status is required.' },
    });
  }
  try {
    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { $or: [{ userId: req.params.id }, { _id: req.params.id }] }
      : { enrollmentNumber: String(req.params.id).toUpperCase() };
    const profile = await StudentProfile.findOne(query);
    if (!profile) {
      return res.status(404).json({
        success: false,
        error: { code: 'PROFILE_NOT_FOUND', message: 'Student profile not found.' },
      });
    }
    if (req.user.role === 'coordinator' && !(await hasStudentAccess(profile, req.user))) {
      return scopeDenied(res);
    }
    let driveId = null;
    let jobId = null;
    if (parsed.data.placementStatus === 'placed') {
      const drive = await jobApplicationService.assertDriveAccess(parsed.data.driveId, req.user);
      if (!scopeMatchesStudent([{
        institution: drive.institution,
        branches: drive.branches || [],
        batches: drive.batches || [],
      }], profile)) {
        return scopeDenied(res);
      }
      const job = await Job.findOne({ _id: parsed.data.jobId, driveId: drive._id }).select('_id');
      if (!job) throw ApiError.notFound('Job not found in the selected placement drive.', 'JOB_NOT_FOUND');
      if (!(await JobApplication.exists({
        jobId: job._id,
        studentId: profile.userId,
        status: 'selected',
      }))) {
        throw ApiError.conflict('A selected application is required to record this placement outcome.', 'SELECTED_APPLICATION_REQUIRED');
      }
      driveId = drive._id;
      jobId = job._id;
    }
    profile.placementStatus = parsed.data.placementStatus;
    profile.placementDriveId = driveId;
    profile.placementJobId = jobId;
    profile.placementHistory.push({
      status: parsed.data.placementStatus,
      driveId,
      jobId,
      changedBy: req.user._id,
      changedAt: new Date(),
    });
    await profile.save();
    return res.status(200).json({ success: true, data: { profile } });
  } catch (error) {
    return next(error);
  }
};

export default {
  getMyProfile,
  upsertMyProfile,
  uploadResume,
  getMyResume,
  downloadMyResume,
  deleteMyResume,
  listStudents,
  getStudentById,
  downloadStudentResumeById,
  verifyStudentProfile,
  assignStudentInstitution,
  updatePlacementStatus,
};
