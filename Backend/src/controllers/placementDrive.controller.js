import PlacementDrive from '../models/placementDrive.model.js';
import Company from '../models/company.model.js';
import Job from '../models/job.model.js';
import JobApplication from '../models/jobApplication.model.js';
import StudentProfile from '../models/studentProfile.model.js';
import { jobApplicationService } from '../services/jobApplication.service.js';
import {
  placementDriveSchema,
  placementDriveUpdateSchema,
} from '../validators/recruitment.validator.js';
import { driveMatchesScope, studentScopeFilter } from '../utils/placementScope.js';
import ApiError from '../utils/apiError.js';
import { validateListApplications } from '../validators/job.validator.js';
import { notifyActiveStudents } from '../services/notification.service.js';

const invalidInput = (res, error, code) => res.status(400).json({
  success: false,
  error: {
    code,
    message: 'Placement drive data is invalid.',
    details: error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
  },
});

const assertDriveScope = async (driveId, user) => jobApplicationService.assertDriveAccess(driveId, user);
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const createPlacementDrive = async (req, res, next) => {
  const parsed = placementDriveSchema.safeParse(req.body);
  if (!parsed.success) return invalidInput(res, parsed.error, 'INVALID_PLACEMENT_DRIVE');
  if (req.user.role !== 'admin' && !driveMatchesScope(req.user.coordinatorScopes, parsed.data)) {
    return res.status(403).json({
      success: false,
      error: { code: 'COORDINATOR_SCOPE_DENIED', message: 'The placement drive is outside your assigned scope.' },
    });
  }
  try {
    const company = await Company.findById(parsed.data.companyId).select('_id');
    if (!company) {
      return res.status(404).json({
        success: false,
        error: { code: 'COMPANY_NOT_FOUND', message: 'Company not found.' },
      });
    }
    const drive = await PlacementDrive.create({
      ...parsed.data,
      startsAt: new Date(parsed.data.startsAt),
      endsAt: new Date(parsed.data.endsAt),
      coordinatorId: req.user._id,
    });
    await notifyActiveStudents({
      title: 'New placement drive',
      message: `${drive.title} at ${drive.institution} has been announced.`,
      type: 'drive_announcement',
      link: `/placement-drives/${drive._id}`,
      dedupeKey: `placement-drive:${drive._id}`,
    }).catch((error) => {
      console.error(`Placement drive announcement failed for ${drive._id}:`, error);
    });
    return res.status(201).json({ success: true, data: { drive } });
  } catch (error) {
    return next(error);
  }
};

export const listPlacementDrives = async (req, res, next) => {
  try {
    const scopes = req.user.coordinatorScopes || [];
    const institutions = scopes
      .map(({ institution }) => (typeof institution === 'string' ? institution.trim() : ''))
      .filter(Boolean);
    const institutionFilters = req.user.role === 'admin'
      ? {}
      : {
        institution: {
          $in: institutions.map((institution) => new RegExp(`^${escapeRegex(institution)}$`, 'i')),
        },
      };
    let drives = await PlacementDrive.find(institutionFilters)
      .sort({ startsAt: -1 })
      .lean();
    if (req.user.role !== 'admin') {
      drives = drives.filter((drive) => driveMatchesScope(req.user.coordinatorScopes, drive));
    }
    return res.status(200).json({ success: true, data: { drives } });
  } catch (error) {
    return next(error);
  }
};

export const getPlacementDrive = async (req, res, next) => {
  try {
    const drive = await assertDriveScope(req.params.driveId, req.user);
    return res.status(200).json({ success: true, data: { drive } });
  } catch (error) {
    return next(error);
  }
};

export const updatePlacementDrive = async (req, res, next) => {
  const parsed = placementDriveUpdateSchema.safeParse(req.body);
  if (!parsed.success) return invalidInput(res, parsed.error, 'INVALID_PLACEMENT_DRIVE');
  try {
    const drive = await assertDriveScope(req.params.driveId, req.user);
    const updates = {
      ...parsed.data,
      ...(parsed.data.startsAt ? { startsAt: new Date(parsed.data.startsAt) } : {}),
      ...(parsed.data.endsAt ? { endsAt: new Date(parsed.data.endsAt) } : {}),
    };
    if (parsed.data.eligibilityCriteria) {
      const currentCriteria = drive.eligibilityCriteria?.toObject?.() || drive.eligibilityCriteria || {};
      updates.eligibilityCriteria = { ...currentCriteria, ...parsed.data.eligibilityCriteria };
    }
    const startsAt = updates.startsAt || drive.startsAt;
    const endsAt = updates.endsAt || drive.endsAt;
    if (startsAt >= endsAt) {
      throw ApiError.badRequest('Placement drive end must be after its start.', 'INVALID_DRIVE_DATES');
    }
    const institution = updates.institution || drive.institution;
    const nextDrive = { ...drive.toObject(), ...updates, institution };
    if (req.user.role !== 'admin' && !driveMatchesScope(req.user.coordinatorScopes, nextDrive)) {
      throw ApiError.forbidden('The updated placement drive is outside your assigned scope.', 'COORDINATOR_SCOPE_DENIED');
    }
    Object.assign(drive, updates);
    await drive.save();
    if (updates.eligibilityCriteria) {
      await Job.updateMany(
        { driveId: drive._id },
        { $set: { eligibilityCriteria: updates.eligibilityCriteria } }
      );
    }
    return res.status(200).json({ success: true, data: { drive } });
  } catch (error) {
    return next(error);
  }
};

export const deletePlacementDrive = async (req, res, next) => {
  try {
    const drive = await assertDriveScope(req.params.driveId, req.user);
    if (drive.status !== 'planned') {
      throw ApiError.conflict('Only planned placement drives can be deleted.', 'DRIVE_NOT_DELETABLE');
    }
    if (await Job.exists({ driveId: drive._id })) {
      throw ApiError.conflict('Placement drives with linked jobs cannot be deleted.', 'DRIVE_HAS_JOBS');
    }
    await PlacementDrive.deleteOne({ _id: drive._id });
    return res.status(200).json({ success: true, data: { deleted: true } });
  } catch (error) {
    return next(error);
  }
};

export const listDriveApplications = async (req, res, next) => {
  const parsed = validateListApplications(req.query);
  if (!parsed.success) return invalidInput(res, parsed.error, 'INVALID_APPLICATION_QUERY');
  try {
    const drive = await assertDriveScope(req.params.driveId, req.user);
    const jobs = await Job.find({ driveId: drive._id }).select('_id title status').lean();
    const filter = { jobId: { $in: jobs.map(({ _id }) => _id) } };
    if (parsed.data.status) filter.status = parsed.data.status;
    if (req.user.role === 'coordinator') {
      const profiles = await StudentProfile.find(studentScopeFilter(req.user.coordinatorScopes))
        .select('userId')
        .lean();
      filter.studentId = { $in: profiles.map(({ userId }) => userId) };
    }
    const skip = (parsed.data.page - 1) * parsed.data.limit;
    const [applications, total] = await Promise.all([
      JobApplication.find(filter)
        .populate({ path: 'jobId', select: 'title status companyId' })
        .populate({ path: 'studentId', select: 'name email avatarUrl' })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsed.data.limit)
        .lean(),
      JobApplication.countDocuments(filter),
    ]);
    return res.status(200).json({
      success: true,
      data: {
        driveId: drive._id,
        applications,
        pagination: {
          page: parsed.data.page,
          limit: parsed.data.limit,
          total,
          pages: Math.ceil(total / parsed.data.limit),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getPlacementProgress = async (req, res, next) => {
  try {
    const drive = await assertDriveScope(req.params.driveId, req.user);
    const jobs = await Job.find({ driveId: drive._id }).select('_id title status applicationsCount').lean();
    const jobIds = jobs.map(({ _id }) => _id);
    const [applicationCounts, placedStudents] = await Promise.all([
      jobIds.length
        ? JobApplication.aggregate([
          { $match: { jobId: { $in: jobIds } } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ])
        : [],
      StudentProfile.countDocuments({
        placementDriveId: drive._id,
        placementStatus: 'placed',
      }),
    ]);
    return res.status(200).json({
      success: true,
      data: {
        driveId: drive._id,
        jobs,
        applicationsByStatus: Object.fromEntries(applicationCounts.map(({ _id, count }) => [_id, count])),
        placedStudents,
      },
    });
  } catch (error) {
    return next(error);
  }
};
