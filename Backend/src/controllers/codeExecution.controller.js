import CodingChallenge from '../models/codingChallenge.model.js';
import env from '../config/env.js';
import { codeExecutionService } from '../services/codeExecution/codeExecution.service.js';
import { LanguageService } from '../services/codeExecution/language.service.js';
import Judge0Provider from '../services/codeExecution/providers/judge0.provider.js';
import { validateExecutionInput } from '../validators/codeExecution.validator.js';

const languageService = new LanguageService(new Judge0Provider());

const sendError = (res, status, code, message, details) => res.status(status).json({
  success: false,
  error: { code, message, ...(details ? { details } : {}) },
});

export const listExecutionLanguages = async (req, res, next) => {
  try {
    const languages = await languageService.listAvailableLanguages();
    return res.status(200).json({ success: true, data: { languages } });
  } catch (error) {
    next(error);
  }
};

export const executeChallengeCode = async (req, res, next) => {
  try {
    const validation = validateExecutionInput(req.body, env.CODE_EXECUTION_MAX_SOURCE_CODE_BYTES);
    if (!validation.isValid) {
      return sendError(res, 400, 'INVALID_EXECUTION_REQUEST', validation.message, validation.details);
    }

    const now = new Date();
    const challenge = await CodingChallenge.findOne({
      slug: req.params.slug,
      status: 'published',
      isActive: true,
      $and: [
        { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: null }, { endDate: { $gt: now } }] },
      ],
    }).select('supportedLanguages');

    if (!challenge) return sendError(res, 404, 'CHALLENGE_NOT_FOUND', 'Challenge not found.');
    if (!challenge.supportedLanguages.includes(validation.sanitized.language)) {
      return sendError(res, 400, 'UNSUPPORTED_LANGUAGE', 'This language is not enabled for the challenge.');
    }

    const result = await codeExecutionService.execute(validation.sanitized);
    return res.status(200).json({ success: true, data: { result } });
  } catch (error) {
    next(error);
  }
};

export default { listExecutionLanguages, executeChallengeCode };
