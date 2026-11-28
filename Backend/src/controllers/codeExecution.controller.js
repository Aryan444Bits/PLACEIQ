import CodingChallenge from '../models/codingChallenge.model.js';
import env from '../config/env.js';
import { codeExecutionService } from '../services/codeExecution/codeExecution.service.js';
import { LanguageService } from '../services/codeExecution/language.service.js';
import Judge0Provider from '../services/codeExecution/providers/judge0.provider.js';
import codeSubmissionService from '../services/codeExecution/codeSubmission.service.js';
import {
  validateExecutionInput,
  validateRunInput,
  validateSubmissionInput,
} from '../validators/codeExecution.validator.js';
import mongoose from 'mongoose';

const languageService = new LanguageService(new Judge0Provider());

const sendError = (res, status, code, message, details) => res.status(status).json({
  success: false,
  error: { code, message, ...(details ? { details } : {}) },
});

const findChallengeForRun = async (challengeId) => {
  if (!mongoose.Types.ObjectId.isValid(challengeId)) {
    return { error: { status: 400, code: 'INVALID_ID', message: 'Invalid challenge ID.' } };
  }
  const challenge = await CodingChallenge.findById(challengeId)
    .select('status isActive startDate endDate deadline supportedLanguages sampleTestCases timeLimitMs memoryLimitMb maxSourceCodeSizeBytes');
  if (!challenge || challenge.status !== 'published' || !challenge.isActive) {
    return { error: { status: 404, code: 'CHALLENGE_NOT_FOUND', message: 'Active challenge not found.' } };
  }
  const now = new Date();
  if (challenge.startDate && challenge.startDate > now) {
    return { error: { status: 409, code: 'CHALLENGE_NOT_OPEN', message: 'This challenge is not open yet.' } };
  }
  const deadline = challenge.endDate || challenge.deadline;
  if (deadline && deadline <= now) {
    return { error: { status: 409, code: 'CHALLENGE_DEADLINE_PASSED', message: 'The challenge deadline has passed.' } };
  }
  return { challenge };
};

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

export const runChallengeCode = async (req, res, next) => {
  try {
    const validation = validateRunInput(req.body, env.CODE_EXECUTION_MAX_SOURCE_CODE_BYTES);
    if (!validation.isValid) {
      return sendError(res, 400, 'INVALID_RUN_REQUEST', validation.message, validation.details);
    }

    const { challenge, error } = await findChallengeForRun(req.params.id);
    if (error) return sendError(res, error.status, error.code, error.message);
    const { language, sourceCode, inputMode, stdin } = validation.sanitized;
    if (!challenge.supportedLanguages.includes(language)) {
      return sendError(res, 400, 'UNSUPPORTED_LANGUAGE', 'This language is not enabled for the challenge.');
    }

    let permittedInput;
    if (inputMode === 'sample') {
      if (!mongoose.Types.ObjectId.isValid(validation.sanitized.sampleTestCaseId)) {
        return sendError(res, 400, 'INVALID_TEST_CASE_ID', 'Invalid sample test-case ID.');
      }
      const sample = challenge.sampleTestCases.id(validation.sanitized.sampleTestCaseId);
      if (!sample) return sendError(res, 404, 'SAMPLE_TEST_CASE_NOT_FOUND', 'Sample test case not found.');
      permittedInput = sample.input;
    } else {
      permittedInput = stdin;
    }

    const result = await codeExecutionService.execute({
      language,
      sourceCode,
      stdin: permittedInput,
      limits: codeExecutionService.getChallengeLimits(challenge),
    });
    return res.status(200).json({ success: true, data: { result } });
  } catch (error) {
    next(error);
  }
};

export const submitChallengeCode = async (req, res, next) => {
  try {
    const validation = validateSubmissionInput(req.body, env.CODE_EXECUTION_MAX_SOURCE_CODE_BYTES);
    if (!validation.isValid) {
      return sendError(res, 400, 'INVALID_SUBMISSION_REQUEST', validation.message, validation.details);
    }

    const submission = await codeSubmissionService.submit({
      challengeId: req.params.id,
      studentId: req.user._id,
      language: validation.sanitized.language,
      sourceCode: validation.sanitized.sourceCode,
      idempotencyKey: req.get('Idempotency-Key'),
    });
    return res.status(['pending', 'evaluating'].includes(submission.status) ? 202 : 200).json({
      success: true,
      data: { submission },
    });
  } catch (error) {
    next(error);
  }
};

const getPagination = (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit };
};

export const listMySubmissions = async (req, res, next) => {
  try {
    const { page, limit } = getPagination(req.query);
    let challengeId;
    if (req.query.challengeId !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(req.query.challengeId)) {
        return sendError(res, 400, 'INVALID_ID', 'Invalid challenge ID.');
      }
      challengeId = req.query.challengeId;
    }
    const history = await codeSubmissionService.listForStudent(req.user._id, {
      challengeId,
      page,
      limit,
    });
    return res.status(200).json({ success: true, data: history });
  } catch (error) {
    next(error);
  }
};

export const listChallengeSubmissions = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, 400, 'INVALID_ID', 'Invalid challenge ID.');
    }
    const { page, limit } = getPagination(req.query);
    const history = await codeSubmissionService.listForStudent(req.user._id, {
      challengeId: req.params.id,
      page,
      limit,
    });
    return res.status(200).json({ success: true, data: history });
  } catch (error) {
    next(error);
  }
};

export const getMySubmission = async (req, res, next) => {
  try {
    const submission = await codeSubmissionService.getForStudent(req.params.submissionId, req.user._id);
    return res.status(200).json({ success: true, data: { submission } });
  } catch (error) {
    next(error);
  }
};

export default {
  listExecutionLanguages,
  executeChallengeCode,
  runChallengeCode,
  submitChallengeCode,
  listMySubmissions,
  listChallengeSubmissions,
  getMySubmission,
};
