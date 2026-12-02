import mongoose from 'mongoose';
import CodingChallenge from '../models/codingChallenge.model.js';
import { announceChallengePublished } from '../services/notification.service.js';
import { validateChallengeInput, validateTestCaseInput } from '../validators/challenge.validator.js';

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const slugify = (value) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const managementProjection = '+publicTestCases +testCases';

const sendError = (res, status, code, message, details) => res.status(status).json({
  success: false,
  error: { code, message, ...(details ? { details } : {}) },
});

const handleValidationError = (res, error) => {
  if (error.name !== 'ValidationError') return false;
  sendError(
    res,
    400,
    'INVALID_CHALLENGE',
    'Challenge data failed validation.',
    Object.values(error.errors).map(({ path, message }) => ({ path, message }))
  );
  return true;
};

const toPublicChallenge = (challenge) => {
  const data = challenge.toObject ? challenge.toObject() : challenge;
  const visibleCases = [
    ...(data.sampleTestCases || []).map((testCase) => ({ ...testCase, visibility: 'sample' })),
    ...(data.publicTestCases || []).map((testCase) => ({ ...testCase, visibility: 'public' })),
  ];

  return {
    _id: data._id,
    title: data.title,
    slug: data.slug,
    description: data.description,
    problemStatement: data.problemStatement,
    difficulty: data.difficulty,
    topic: data.topic,
    tags: data.tags,
    constraints: data.constraints,
    inputFormat: data.inputFormat,
    outputFormat: data.outputFormat,
    supportedLanguages: data.supportedLanguages,
    starterCode: data.starterCode,
    testCases: visibleCases,
    timeLimitMs: data.timeLimitMs,
    memoryLimitMb: data.memoryLimitMb,
    maxSourceCodeSizeBytes: data.maxSourceCodeSizeBytes,
    points: data.points,
    maxSubmissions: data.maxSubmissions,
    startDate: data.startDate,
    endDate: data.endDate,
    status: data.status,
  };
};

const partitionTestCases = (cases) => ({
  sampleTestCases: cases.filter(({ visibility }) => visibility === 'sample'),
  publicTestCases: cases.filter(({ visibility }) => visibility === 'public'),
  testCases: cases.filter(({ visibility }) => visibility === 'hidden'),
});

const normalizeStatus = (requestedStatus, startDate, endDate, now = new Date()) => {
  if (!requestedStatus || requestedStatus === 'draft') {
    return { status: 'draft', isActive: false };
  }
  if (endDate && new Date(endDate) <= now) {
    return { error: 'End date must be in the future to publish a challenge.' };
  }
  if (requestedStatus === 'scheduled' && (!startDate || new Date(startDate) <= now)) {
    return { error: 'A scheduled challenge requires a future start date.' };
  }
  if (startDate && new Date(startDate) > now) {
    return { status: 'scheduled', isActive: false };
  }
  return { status: 'published', isActive: true };
};

const assignChallengeInput = (challenge, input) => {
  const { testCases, status, ...fields } = input;
  Object.assign(challenge, fields);
  if (input.startDate !== undefined) challenge.startDate = input.startDate;
  if (input.endDate !== undefined) {
    challenge.endDate = input.endDate;
    challenge.deadline = input.endDate;
  }
  if (testCases !== undefined) {
    Object.assign(challenge, partitionTestCases(testCases));
  }
  if (status !== undefined) {
    const resolved = normalizeStatus(status, challenge.startDate, challenge.endDate);
    if (resolved.error) return resolved;
    Object.assign(challenge, resolved);
  } else if (challenge.status === 'scheduled' || challenge.status === 'published') {
    const resolved = normalizeStatus(challenge.status, challenge.startDate, challenge.endDate);
    if (resolved.error) return resolved;
    Object.assign(challenge, resolved);
  }
  return null;
};

export const listPublicChallenges = async (req, res, next) => {
  try {
    const now = new Date();
    const challenges = await CodingChallenge.find({
      status: 'published',
      isActive: true,
      $and: [
        { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: null }, { endDate: { $gt: now } }] },
      ],
    })
      .select('title slug description difficulty topic tags points startDate endDate timeLimitMs')
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, data: { challenges } });
  } catch (err) {
    next(err);
  }
};

export const getPublicChallenge = async (req, res, next) => {
  try {
    const now = new Date();
    const challenge = await CodingChallenge.findOne({
      slug: req.params.slug,
      status: 'published',
      isActive: true,
      $and: [
        { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: null }, { endDate: { $gt: now } }] },
      ],
    })
      .select('+publicTestCases')
      .select('-testCases');

    if (!challenge) return sendError(res, 404, 'CHALLENGE_NOT_FOUND', 'Challenge not found.');
    return res.status(200).json({ success: true, data: { challenge: toPublicChallenge(challenge) } });
  } catch (err) {
    next(err);
  }
};

export const listManagedChallenges = async (req, res, next) => {
  try {
    const challenges = await CodingChallenge.find({})
      .select(managementProjection)
      .populate('createdBy', 'name email')
      .sort({ updatedAt: -1 });
    return res.status(200).json({ success: true, data: { challenges } });
  } catch (err) {
    next(err);
  }
};

export const createChallenge = async (req, res, next) => {
  try {
    const validation = validateChallengeInput(req.body);
    if (!validation.isValid) {
      return sendError(res, 400, validation.code, validation.message, validation.details);
    }

    const input = validation.sanitized;
    const challenge = new CodingChallenge({
      ...input,
      slug: input.slug || slugify(input.title) || `challenge-${new mongoose.Types.ObjectId().toString()}`,
      createdBy: req.user._id,
    });
    const statusError = assignChallengeInput(challenge, input);
    if (statusError) return sendError(res, 400, 'INVALID_PUBLICATION_SCHEDULE', statusError.error);

    await challenge.save();
    if (challenge.status === 'published') {
      await announceChallengePublished(challenge).catch((error) => {
        console.error(`Challenge announcement failed for ${challenge._id}:`, error);
      });
    }
    return res.status(201).json({
      success: true,
      message: 'Challenge created successfully.',
      data: { challenge },
    });
  } catch (err) {
    if (err.code === 11000) return sendError(res, 409, 'CHALLENGE_SLUG_EXISTS', 'A challenge with this slug already exists.');
    if (handleValidationError(res, err)) return;
    next(err);
  }
};

export const updateChallenge = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return sendError(res, 400, 'INVALID_ID', 'Invalid challenge ID.');
    const validation = validateChallengeInput(req.body, { partial: true });
    if (!validation.isValid) {
      return sendError(res, 400, validation.code, validation.message, validation.details);
    }
    if (Object.keys(validation.sanitized).length === 0) {
      return sendError(res, 400, 'EMPTY_UPDATE', 'Provide at least one challenge field to update.');
    }

    const challenge = await CodingChallenge.findById(req.params.id).select(managementProjection);
    if (!challenge) return sendError(res, 404, 'CHALLENGE_NOT_FOUND', 'Challenge not found.');

    const wasPublished = challenge.status === 'published';
    const statusError = assignChallengeInput(challenge, validation.sanitized);
    if (statusError) return sendError(res, 400, 'INVALID_PUBLICATION_SCHEDULE', statusError.error);

    await challenge.save();
    if (!wasPublished && challenge.status === 'published') {
      await announceChallengePublished(challenge).catch((error) => {
        console.error(`Challenge announcement failed for ${challenge._id}:`, error);
      });
    }
    return res.status(200).json({
      success: true,
      message: 'Challenge updated successfully.',
      data: { challenge },
    });
  } catch (err) {
    if (err.code === 11000) return sendError(res, 409, 'CHALLENGE_SLUG_EXISTS', 'A challenge with this slug already exists.');
    if (handleValidationError(res, err)) return;
    next(err);
  }
};

export const deleteChallenge = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return sendError(res, 400, 'INVALID_ID', 'Invalid challenge ID.');
    const result = await CodingChallenge.deleteOne({ _id: req.params.id });
    if (!result.deletedCount) return sendError(res, 404, 'CHALLENGE_NOT_FOUND', 'Challenge not found.');
    return res.status(200).json({ success: true, message: 'Challenge deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

const findManagedChallenge = async (id) => CodingChallenge.findById(id).select(managementProjection);

export const addTestCase = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return sendError(res, 400, 'INVALID_ID', 'Invalid challenge ID.');
    const validation = validateTestCaseInput(req.body);
    if (!validation.isValid) return sendError(res, 400, validation.code, validation.message);
    const challenge = await findManagedChallenge(req.params.id);
    if (!challenge) return sendError(res, 404, 'CHALLENGE_NOT_FOUND', 'Challenge not found.');

    const group = validation.sanitized.visibility === 'sample'
      ? 'sampleTestCases'
      : validation.sanitized.visibility === 'public' ? 'publicTestCases' : 'testCases';
    const maxCount = group === 'sampleTestCases' ? 20 : 200;
    if (challenge[group].length >= maxCount) {
      return sendError(res, 400, 'TEST_CASE_LIMIT', `No more than ${maxCount} ${validation.sanitized.visibility} test cases are allowed.`);
    }
    const totalCount = challenge.sampleTestCases.length
      + challenge.publicTestCases.length
      + challenge.testCases.length;
    if (totalCount >= 200) {
      return sendError(res, 400, 'TEST_CASE_LIMIT', 'A challenge cannot have more than 200 test cases.');
    }
    challenge[group].push(validation.sanitized);
    await challenge.save();
    return res.status(201).json({ success: true, data: { challenge } });
  } catch (err) {
    if (handleValidationError(res, err)) return;
    next(err);
  }
};

export const updateTestCase = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id) || !isValidId(req.params.caseId)) {
      return sendError(res, 400, 'INVALID_ID', 'Invalid challenge or test-case ID.');
    }
    const validation = validateTestCaseInput(req.body);
    if (!validation.isValid) return sendError(res, 400, validation.code, validation.message);
    const challenge = await findManagedChallenge(req.params.id);
    if (!challenge) return sendError(res, 404, 'CHALLENGE_NOT_FOUND', 'Challenge not found.');

    const groups = ['sampleTestCases', 'publicTestCases', 'testCases'];
    let existing;
    for (const group of groups) {
      existing = challenge[group].id(req.params.caseId);
      if (existing) {
        if (group === 'sampleTestCases' && validation.sanitized.visibility !== 'sample') {
          challenge.sampleTestCases.pull(req.params.caseId);
          challenge[validation.sanitized.visibility === 'public' ? 'publicTestCases' : 'testCases'].push(validation.sanitized);
        } else if (group === 'publicTestCases' && validation.sanitized.visibility !== 'public') {
          challenge.publicTestCases.pull(req.params.caseId);
          challenge[validation.sanitized.visibility === 'sample' ? 'sampleTestCases' : 'testCases'].push(validation.sanitized);
        } else if (group === 'testCases' && validation.sanitized.visibility !== 'hidden') {
          challenge.testCases.pull(req.params.caseId);
          challenge[validation.sanitized.visibility === 'sample' ? 'sampleTestCases' : 'publicTestCases'].push(validation.sanitized);
        } else {
          Object.assign(existing, validation.sanitized);
        }
        break;
      }
    }
    if (!existing) return sendError(res, 404, 'TEST_CASE_NOT_FOUND', 'Test case not found.');
    await challenge.save();
    return res.status(200).json({ success: true, data: { challenge } });
  } catch (err) {
    if (handleValidationError(res, err)) return;
    next(err);
  }
};

export const deleteTestCase = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id) || !isValidId(req.params.caseId)) {
      return sendError(res, 400, 'INVALID_ID', 'Invalid challenge or test-case ID.');
    }
    const challenge = await findManagedChallenge(req.params.id);
    if (!challenge) return sendError(res, 404, 'CHALLENGE_NOT_FOUND', 'Challenge not found.');

    const groups = ['sampleTestCases', 'publicTestCases', 'testCases'];
    const group = groups.find((name) => challenge[name].id(req.params.caseId));
    if (!group) return sendError(res, 404, 'TEST_CASE_NOT_FOUND', 'Test case not found.');
    challenge[group].pull(req.params.caseId);
    await challenge.save();
    return res.status(200).json({ success: true, data: { challenge } });
  } catch (err) {
    if (handleValidationError(res, err)) return;
    next(err);
  }
};

export default {
  listPublicChallenges,
  getPublicChallenge,
  listManagedChallenges,
  createChallenge,
  updateChallenge,
  deleteChallenge,
  addTestCase,
  updateTestCase,
  deleteTestCase,
};
