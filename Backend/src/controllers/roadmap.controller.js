import roadmapService from '../services/roadmap.service.js';
import {
  validateCreateRoadmap,
  validateRegenerateRoadmap,
  validateUpdateRoadmapTask,
} from '../validators/roadmap.validator.js';

const validationError = (res, error) => res.status(400).json({
  success: false,
  error: {
    code: 'INVALID_ROADMAP_REQUEST',
    message: 'Roadmap request is invalid.',
    details: error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
  },
});

export const generateRoadmap = async (req, res, next) => {
  const parsed = validateCreateRoadmap(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    const result = await roadmapService.generate({
      ...parsed.data,
      studentId: req.user._id,
    });
    return res.status(result.created ? 201 : 200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const getRoadmap = async (req, res, next) => {
  try {
    const roadmap = await roadmapService.getRoadmap(req.user._id);
    return res.status(200).json({ success: true, data: { roadmap } });
  } catch (error) {
    return next(error);
  }
};

export const updateRoadmapTask = async (req, res, next) => {
  const parsed = validateUpdateRoadmapTask(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    const result = await roadmapService.updateTask({
      ...parsed.data,
      studentId: req.user._id,
      stepId: req.params.stepId,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return next(error);
  }
};

export const getRoadmapProgress = async (req, res, next) => {
  try {
    let week;
    if (req.query.week !== undefined) {
      week = Number(req.query.week);
      if (!Number.isInteger(week) || week < 1 || week > 24) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ROADMAP_WEEK',
            message: 'Week must be an integer between 1 and 24.',
          },
        });
      }
    }
    const progress = await roadmapService.getWeeklyProgress(req.user._id, week);
    return res.status(200).json({ success: true, data: { progress } });
  } catch (error) {
    return next(error);
  }
};

export const regenerateRoadmap = async (req, res, next) => {
  const parsed = validateRegenerateRoadmap(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    const result = await roadmapService.regenerate({
      ...parsed.data,
      studentId: req.user._id,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return next(error);
  }
};
