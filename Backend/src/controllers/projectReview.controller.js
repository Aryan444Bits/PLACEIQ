import mongoose from 'mongoose';
import projectReviewService from '../services/projectReview.service.js';
import { validateCreateProjectReview } from '../validators/projectReview.validator.js';

const validationError = (res, error) => res.status(400).json({
  success: false,
  error: {
    code: 'INVALID_PROJECT_REVIEW_REQUEST',
    message: 'Project review request is invalid.',
    details: error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
  },
});

export const createProjectReview = async (req, res, next) => {
  const parsed = validateCreateProjectReview(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    const review = await projectReviewService.create({
      studentId: req.user._id,
      repoUrl: parsed.data.repoUrl,
    });
    return res.status(201).json({ success: true, data: { review } });
  } catch (error) {
    return next(error);
  }
};

export const getProjectReviewHistory = async (req, res, next) => {
  try {
    const history = await projectReviewService.getHistory({
      studentId: req.user._id,
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.status(200).json({ success: true, data: history });
  } catch (error) {
    return next(error);
  }
};

export const getProjectReview = async (req, res, next) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_ID',
        message: 'Project review ID is invalid.',
      },
    });
  }
  try {
    const review = await projectReviewService.getById({
      studentId: req.user._id,
      reviewId: req.params.id,
    });
    return res.status(200).json({ success: true, data: { review } });
  } catch (error) {
    return next(error);
  }
};
