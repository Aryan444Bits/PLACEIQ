import { createHash, randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import ApiError from '../../utils/apiError.js';
import CodingChallenge from '../../models/codingChallenge.model.js';
import CodingChallengeAttempt from '../../models/codingChallengeAttempt.model.js';
import CodingSubmission from '../../models/codingSubmission.model.js';
import env from '../../config/env.js';
import codeExecutionService from './codeExecution.service.js';
import candidateMatchingService from '../candidateMatching.service.js';

const WORKER_LEASE_MS = 5 * 60 * 1000;
const RECOVERY_INTERVAL_MS = 30 * 1000;
const isDuplicateKeyError = (error) => error && error.code === 11000;

const makeRequestHash = ({ challengeId, language, sourceCode }) => createHash('sha256')
  .update(JSON.stringify([String(challengeId), language, sourceCode]))
  .digest('hex');

const mapExecutionResult = (execution, testCase, index, comparator) => {
  let status = execution.status;
  let passed = false;
  if (status === 'completed') {
    passed = !execution.result.outputTruncated && comparator(
      execution.result.stdout,
      testCase.expectedOutput,
      testCase.comparison
    );
    status = passed ? 'accepted' : 'wrong_answer';
  }

  return {
    testCaseId: testCase.testCaseId,
    testNumber: index + 1,
    visibility: testCase.visibility,
    passed,
    runtimeMs: execution.result?.runtimeMs ?? null,
    memoryMb: execution.result?.memoryKb == null
      ? null
      : Number((execution.result.memoryKb / 1024).toFixed(2)),
    status,
    pointsAwarded: passed ? Number(testCase.points || 0) : 0,
  };
};

const resolveVerdict = (results) => {
  const statuses = new Set(results.map(({ status }) => status));
  if (statuses.has('system_error')) return 'system_error';
  for (const status of [
    'compilation_error',
    'time_limit_exceeded',
    'memory_limit_exceeded',
    'runtime_error',
    'wrong_answer',
  ]) {
    if (statuses.has(status)) return status;
  }
  return 'accepted';
};

const publicSubmission = (submission) => ({
  _id: submission._id,
  challengeId: submission.challengeId,
  studentId: submission.studentId,
  language: submission.language,
  code: submission.code,
  status: submission.status,
  passedTests: submission.passedTests,
  totalTests: submission.totalTests,
  runtimeMs: submission.runtimeMs,
  memoryMb: submission.memoryMb,
  pointsAwarded: submission.pointsAwarded,
  errorMessage: submission.errorMessage,
  compileOutput: submission.compileOutput,
  testResults: (submission.testResults || []).map((result) => {
    const safeResult = {
      testCaseId: result.testCaseId,
      testNumber: result.testNumber,
      passed: result.passed,
      status: result.status,
    };
    if (result.visibility !== 'hidden') {
      Object.assign(safeResult, {
        visibility: result.visibility,
        runtimeMs: result.runtimeMs,
        memoryMb: result.memoryMb,
        pointsAwarded: result.pointsAwarded,
      });
    }
    return safeResult;
  }),
  submittedAt: submission.submittedAt,
  createdAt: submission.createdAt,
  updatedAt: submission.updatedAt,
});

export class CodeSubmissionService {
  constructor({
    executionService = codeExecutionService,
    config = env,
    submissionModel = CodingSubmission,
    challengeModel = CodingChallenge,
    attemptModel = CodingChallengeAttempt,
    workerId = randomUUID(),
    invalidateRecommendations = () => candidateMatchingService.invalidateAllPublishedJobs(),
  } = {}) {
    this.executionService = executionService;
    this.config = config;
    this.submissionModel = submissionModel;
    this.challengeModel = challengeModel;
    this.attemptModel = attemptModel;
    this.workerId = workerId;
    this.invalidateRecommendations = invalidateRecommendations;
    this.activeWorkers = 0;
    this.pumping = false;
    this.recoveryTimer = null;
  }

  async findOpenChallenge(challengeId) {
    if (!mongoose.Types.ObjectId.isValid(challengeId)) {
      throw ApiError.badRequest('Invalid challenge ID.', 'INVALID_ID');
    }
    const challenge = await this.challengeModel.findById(challengeId)
      .select('+publicTestCases +testCases');
    if (!challenge || challenge.status !== 'published' || !challenge.isActive) {
      throw ApiError.notFound('Active challenge not found.', 'CHALLENGE_NOT_FOUND');
    }
    const now = new Date();
    if (challenge.startDate && challenge.startDate > now) {
      throw new ApiError(409, 'This challenge is not open yet.', 'CHALLENGE_NOT_OPEN');
    }
    const deadline = challenge.endDate || challenge.deadline;
    if (deadline && deadline <= now) {
      throw new ApiError(409, 'The challenge submission deadline has passed.', 'CHALLENGE_DEADLINE_PASSED');
    }
    return challenge;
  }

  async ensureAttemptCounter(challengeId, studentId) {
    const filter = { challengeId, studentId };
    const legacyCount = await this.submissionModel.countDocuments({
      ...filter,
      idempotencyKey: { $exists: false },
    });
    try {
      await this.attemptModel.updateOne(filter, {
        $setOnInsert: {
          submissionCount: legacyCount,
          reservedSubmissionIds: [],
        },
      }, { upsert: true });
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }
    return filter;
  }

  async reserveSubmissionCount(submission, maxSubmissions) {
    if (submission.countReserved) return true;
    const filter = await this.ensureAttemptCounter(submission.challengeId, submission.studentId);
    const submissionId = submission._id;
    const counter = await this.attemptModel.findOne(filter).select('+reservedSubmissionIds');
    if (counter?.reservedSubmissionIds.some((id) => id.equals(submissionId))) {
      await this.submissionModel.updateOne({ _id: submissionId }, { $set: { countReserved: true } });
      return true;
    }

    const limit = maxSubmissions == null ? Number.MAX_SAFE_INTEGER : maxSubmissions;
    const updatedCounter = await this.attemptModel.findOneAndUpdate({
      ...filter,
      submissionCount: { $lt: limit },
      reservedSubmissionIds: { $ne: submissionId },
    }, {
      $inc: { submissionCount: 1 },
      $addToSet: { reservedSubmissionIds: submissionId },
    }, { new: true });
    if (!updatedCounter) {
      const alreadyReserved = await this.attemptModel.findOne({
        ...filter,
        reservedSubmissionIds: submissionId,
      });
      if (!alreadyReserved) return false;
    }

    await this.submissionModel.updateOne({ _id: submissionId }, { $set: { countReserved: true } });
    return true;
  }

  async submit({ challengeId, studentId, language, sourceCode, idempotencyKey }) {
    if (!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey || '')) {
      throw ApiError.badRequest(
        'A valid Idempotency-Key header is required.',
        'IDEMPOTENCY_KEY_REQUIRED'
      );
    }
    const requestHash = makeRequestHash({ challengeId, language, sourceCode });
    let existing = await this.submissionModel.findOne({ studentId, idempotencyKey })
      .select('+requestHash +countReserved');
    if (existing) {
      if (existing.requestHash !== requestHash) {
        throw new ApiError(409, 'This idempotency key was already used for a different request.', 'IDEMPOTENCY_KEY_CONFLICT');
      }
      if (existing.status === 'pending' && !existing.countReserved) {
        const challenge = await this.challengeModel.findById(existing.challengeId);
        if (!challenge || !await this.reserveSubmissionCount(existing, challenge.maxSubmissions)) {
          await this.submissionModel.deleteOne({ _id: existing._id, status: 'pending' });
          throw new ApiError(429, 'The maximum number of submissions for this challenge has been reached.', 'SUBMISSION_LIMIT_REACHED');
        }
      }
      if (existing.status === 'pending') this.wake();
      return publicSubmission(existing);
    }

    const challenge = await this.findOpenChallenge(challengeId);
    if (!challenge.supportedLanguages.includes(language)) {
      throw ApiError.badRequest('This language is not enabled for the challenge.', 'UNSUPPORTED_LANGUAGE');
    }
    const limits = this.executionService.getChallengeLimits(challenge);
    this.executionService.languageService.getLanguage(language);
    this.executionService.validateSourceCode(sourceCode, limits.maxSourceCodeBytes);

    const cases = [
      ...challenge.sampleTestCases.map((testCase) => ({ ...testCase.toObject(), visibility: 'sample' })),
      ...challenge.publicTestCases.map((testCase) => ({ ...testCase.toObject(), visibility: 'public' })),
      ...challenge.testCases.map((testCase) => ({ ...testCase.toObject(), visibility: 'hidden' })),
    ];
    if (cases.length === 0) {
      throw new ApiError(409, 'This challenge has no test cases configured.', 'CHALLENGE_TESTS_UNAVAILABLE');
    }

    await this.ensureAttemptCounter(challenge._id, studentId);
    const submission = new this.submissionModel({
      _id: new mongoose.Types.ObjectId(),
      challengeId: challenge._id,
      studentId,
      language,
      code: sourceCode,
      status: 'pending',
      idempotencyKey,
      requestHash,
      submittedAt: new Date(),
      totalTests: cases.length,
      evaluationLimits: limits,
      evaluationPoints: Number(challenge.points || 0),
      evaluationCases: cases.map((testCase) => ({
        testCaseId: testCase._id,
        visibility: testCase.visibility,
        input: testCase.input,
        expectedOutput: testCase.expectedOutput,
        points: testCase.points,
        comparison: testCase.comparison,
        judge0Token: null,
      })),
    });
    try {
      await submission.save();
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      existing = await this.submissionModel.findOne({ studentId, idempotencyKey })
        .select('+requestHash +countReserved');
      if (!existing) throw error;
      if (existing.requestHash !== requestHash) {
        throw new ApiError(409, 'This idempotency key was already used for a different request.', 'IDEMPOTENCY_KEY_CONFLICT');
      }
      if (existing.status === 'pending') this.wake();
      return publicSubmission(existing);
    }

    const reserved = await this.reserveSubmissionCount(submission, challenge.maxSubmissions);
    if (!reserved) {
      await this.submissionModel.deleteOne({ _id: submission._id });
      throw new ApiError(429, 'The maximum number of submissions for this challenge has been reached.', 'SUBMISSION_LIMIT_REACHED');
    }

    this.wake();
    return publicSubmission(submission);
  }

  wake() {
    this.pump().catch((error) => {
      console.error('Challenge submission worker failed:', error);
    });
  }

  async claimNextPending() {
    const now = new Date();
    return this.submissionModel.findOneAndUpdate({
      status: 'pending',
      countReserved: true,
    }, {
      $set: {
        status: 'evaluating',
        workerId: this.workerId,
        workerLeaseUntil: new Date(now.getTime() + WORKER_LEASE_MS),
      },
    }, {
      new: true,
      sort: { submittedAt: 1 },
    }).select('+evaluationCases +evaluationLimits +evaluationPoints');
  }

  async pump() {
    if (this.pumping) return;
    this.pumping = true;
    try {
      while (this.activeWorkers < this.config.CODE_EXECUTION_MAX_CONCURRENCY) {
        const submission = await this.claimNextPending();
        if (!submission) break;
        this.activeWorkers += 1;
        this.process(submission)
          .catch((error) => console.error('Challenge submission evaluation failed:', error))
          .finally(() => {
            this.activeWorkers -= 1;
            setTimeout(() => this.wake(), 0).unref();
          });
      }
    } finally {
      this.pumping = false;
    }
  }

  async process(submission) {
    const heartbeat = setInterval(() => {
      this.submissionModel.updateOne({
        _id: submission._id,
        status: 'evaluating',
        workerId: this.workerId,
      }, {
        $set: { workerLeaseUntil: new Date(Date.now() + WORKER_LEASE_MS) },
      }).catch((error) => console.error('Submission worker lease renewal failed:', error));
    }, Math.floor(WORKER_LEASE_MS / 3));
    heartbeat.unref();

    try {
      if (!submission.evaluationCases.length || !submission.evaluationLimits) {
        await this.finishWithSystemError(submission, 'Submission could not be evaluated.');
        return;
      }
      const limits = submission.evaluationLimits;
      const executions = await this.executionService.executeBatch({
        language: submission.language,
        sourceCode: submission.code,
        testCases: submission.evaluationCases,
        limits,
        onToken: async (index, token) => {
          const result = await this.submissionModel.updateOne({
            _id: submission._id,
            status: 'evaluating',
            workerId: this.workerId,
          }, {
            $set: { [`evaluationCases.${index}.judge0Token`]: token },
          });
          if (!result.matchedCount) {
            throw new Error('Submission worker lease was lost before the provider token was saved.');
          }
          submission.evaluationCases[index].judge0Token = token;
        },
      });

      const results = executions.map((execution, index) => mapExecutionResult(
        execution,
        submission.evaluationCases[index],
        index,
        this.executionService.comparator
      ));
      const totalWeight = submission.evaluationCases.reduce(
        (sum, testCase) => sum + Number(testCase.points || 0),
        0
      );
      const passedWeight = results.reduce((sum, result) => sum + result.pointsAwarded, 0);
      const maxPoints = Number(submission.evaluationPoints || 0);
      const verdict = resolveVerdict(results);
      const score = verdict === 'system_error' || totalWeight === 0
        ? 0
        : Math.round(maxPoints * passedWeight / totalWeight);
      const runtimes = results.map(({ runtimeMs }) => runtimeMs).filter(Number.isFinite);
      const memories = results.map(({ memoryMb }) => memoryMb).filter(Number.isFinite);
      const errorMessage = verdict === 'system_error'
        ? 'One or more test cases could not be evaluated. Please try again.'
        : null;
      const compileOutput = executions.find(({ status }) => status === 'compilation_error')
        ?.result?.compileOutput || null;

      const saved = await this.submissionModel.updateOne({
        _id: submission._id,
        status: 'evaluating',
        workerId: this.workerId,
      }, {
        $set: {
          status: verdict,
          passedTests: results.filter(({ passed }) => passed).length,
          totalTests: results.length,
          pointsAwarded: score,
          runtimeMs: runtimes.reduce((sum, runtime) => sum + runtime, 0),
          memoryMb: memories.length ? Math.max(...memories) : 0,
          errorMessage,
          compileOutput,
          testResults: results,
          evaluationCases: [],
          workerId: null,
          workerLeaseUntil: null,
        },
      }, { runValidators: true });
      if (saved.matchedCount) {
        await Promise.resolve(this.invalidateRecommendations()).catch((error) => {
          console.error('Candidate recommendation invalidation failed:', error.code || error.message);
        });
      }
    } catch (error) {
      if (error.code === 'EXECUTION_QUEUE_FULL') {
        await this.submissionModel.updateOne({
          _id: submission._id,
          status: 'evaluating',
          workerId: this.workerId,
        }, {
          $set: {
            status: 'pending',
            workerId: null,
            workerLeaseUntil: null,
          },
        });
        setTimeout(() => this.wake(), 1000).unref();
        return;
      }
      console.error('Challenge submission processing failed:', error);
      await this.finishWithSystemError(submission, 'Submission could not be evaluated. Please try again.');
    } finally {
      clearInterval(heartbeat);
    }
  }

  finishWithSystemError(submission, message) {
    return this.submissionModel.updateOne({
      _id: submission._id,
      status: 'evaluating',
      workerId: this.workerId,
    }, {
      $set: {
        status: 'system_error',
        pointsAwarded: 0,
        errorMessage: message,
        evaluationCases: [],
        workerId: null,
        workerLeaseUntil: null,
      },
    });
  }

  async recoverPending() {
    const now = new Date();
    await this.submissionModel.updateMany({
      status: 'evaluating',
      $or: [
        { workerLeaseUntil: { $lte: now } },
        { workerLeaseUntil: null },
      ],
    }, {
      $set: {
        status: 'pending',
        workerId: null,
        workerLeaseUntil: null,
      },
    });

    const unreserved = await this.submissionModel.find({
      status: 'pending',
      countReserved: false,
      idempotencyKey: { $type: 'string' },
    }).select('+countReserved +idempotencyKey');
    for (const submission of unreserved) {
      const challenge = await this.challengeModel.findById(submission.challengeId);
      if (!challenge) {
        await this.submissionModel.updateOne({ _id: submission._id, status: 'pending' }, {
          $set: {
            status: 'system_error',
            errorMessage: 'The challenge is no longer available for evaluation.',
            evaluationCases: [],
          },
        });
        continue;
      }
      if (!await this.reserveSubmissionCount(submission, challenge.maxSubmissions)) {
        await this.submissionModel.updateOne({ _id: submission._id, status: 'pending' }, {
          $set: {
            status: 'system_error',
            errorMessage: 'The challenge submission limit was reached before this request could be reserved.',
            evaluationCases: [],
          },
        });
      }
    }
    this.wake();
  }

  startRecovery() {
    if (this.recoveryTimer) return this.recoveryTimer;
    this.recoverPending().catch((error) => console.error('Pending submission recovery failed:', error));
    this.recoveryTimer = setInterval(() => {
      this.recoverPending().catch((error) => console.error('Pending submission recovery failed:', error));
    }, RECOVERY_INTERVAL_MS);
    this.recoveryTimer.unref();
    return this.recoveryTimer;
  }

  async listForStudent(studentId, { challengeId, page = 1, limit = 20 } = {}) {
    const filter = { studentId: new mongoose.Types.ObjectId(String(studentId)) };
    if (challengeId) filter.challengeId = new mongoose.Types.ObjectId(String(challengeId));
    const [submissions, totalCount, stats] = await Promise.all([
      this.submissionModel.find(filter)
        .sort({ submittedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      this.submissionModel.countDocuments(filter),
      this.submissionModel.aggregate([
        { $match: filter },
        { $sort: { submittedAt: -1 } },
        {
          $group: {
            _id: '$challengeId',
            bestScore: { $max: '$pointsAwarded' },
            latestScore: { $first: '$pointsAwarded' },
            isCompleted: { $max: { $cond: [{ $eq: ['$status', 'accepted'] }, 1, 0] } },
          },
        },
      ]),
    ]);
    return {
      submissions: submissions.map(publicSubmission),
      pagination: { totalCount, page, limit, totalPages: Math.ceil(totalCount / limit) },
      challengeStats: stats.map((stat) => ({
        challengeId: stat._id,
        bestScore: stat.bestScore,
        latestScore: stat.latestScore,
        isCompleted: stat.isCompleted === 1,
      })),
    };
  }

  async getForStudent(submissionId, studentId) {
    if (!mongoose.Types.ObjectId.isValid(submissionId)) {
      throw ApiError.badRequest('Invalid submission ID.', 'INVALID_ID');
    }
    const submission = await this.submissionModel.findOne({ _id: submissionId, studentId });
    if (!submission) throw ApiError.notFound('Submission not found.', 'SUBMISSION_NOT_FOUND');
    return publicSubmission(submission);
  }
}

export const codeSubmissionService = new CodeSubmissionService();
export default codeSubmissionService;
