import mockInterviewService from '../services/mockInterview.service.js';
import { validateCreateInterview } from '../validators/mockInterview.validator.js';

const sendValidationError = (res, error) => res.status(400).json({
  success: false,
  error: {
    code: 'INVALID_INTERVIEW_REQUEST',
    message: 'Interview configuration is invalid.',
    details: error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
  },
});

export const createMockInterview = async (req, res, next) => {
  const parsed = validateCreateInterview(req.body);
  if (!parsed.success) return sendValidationError(res, parsed.error);
  try {
    const interview = await mockInterviewService.createSession({
      ...parsed.data,
      studentId: req.user._id,
    });
    return res.status(201).json({ success: true, data: { interview } });
  } catch (error) {
    return next(error);
  }
};

export const getMockInterview = async (req, res, next) => {
  try {
    const interview = await mockInterviewService.getSession({
      interviewId: req.params.id,
      studentId: req.user._id,
    });
    return res.status(200).json({ success: true, data: { interview } });
  } catch (error) {
    return next(error);
  }
};
