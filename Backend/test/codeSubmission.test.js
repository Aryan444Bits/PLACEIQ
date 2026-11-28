import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import CodingChallenge from '../src/models/codingChallenge.model.js';
import { CodeSubmissionService } from '../src/services/codeExecution/codeSubmission.service.js';
import { compareOutput } from '../src/services/codeExecution/outputComparator.js';

const query = (resolve) => ({
  select() { return this; },
  then(onFulfilled, onRejected) {
    return Promise.resolve().then(resolve).then(onFulfilled, onRejected);
  },
});

const makeChallenge = (maxSubmissions = 1) => new CodingChallenge({
  title: 'Workflow test',
  slug: 'workflow-test',
  description: 'Challenge description',
  problemStatement: 'Print the result.',
  difficulty: 'easy',
  topic: 'Testing',
  supportedLanguages: ['javascript'],
  status: 'published',
  isActive: true,
  points: 100,
  maxSubmissions,
  sampleTestCases: [{
    input: 'visible input',
    expectedOutput: 'visible output\n',
    visibility: 'sample',
    points: 1,
  }],
  publicTestCases: [{
    input: 'public input',
    expectedOutput: 'public output',
    visibility: 'public',
    points: 1,
  }],
  testCases: [{
    input: 'private hidden input',
    expectedOutput: 'private hidden output',
    visibility: 'hidden',
    points: 2,
  }],
});

const createMemoryModels = (challenge) => {
  const submissions = [];
  const counters = new Map();
  const counterKey = ({ challengeId, studentId }) => `${challengeId}:${studentId}`;

  class MemorySubmission {
    constructor(data) {
      Object.assign(this, data);
      this._id = data._id || new mongoose.Types.ObjectId();
      this.createdAt = new Date();
      this.updatedAt = this.createdAt;
    }

    async save() {
      if (submissions.some(({ studentId, idempotencyKey }) => (
        String(studentId) === String(this.studentId) && idempotencyKey === this.idempotencyKey
      ))) {
        const error = new Error('Duplicate idempotency key');
        error.code = 11000;
        throw error;
      }
      submissions.push(this);
      return this;
    }

    static findOne(filter) {
      return query(() => submissions.find((item) => (
        String(item.studentId) === String(filter.studentId)
        && (filter.idempotencyKey !== undefined
          ? item.idempotencyKey === filter.idempotencyKey
          : String(item._id) === String(filter._id))
      )) || null);
    }

    static countDocuments() {
      return Promise.resolve(0);
    }

    static updateOne(filter, update) {
      const submission = submissions.find((item) => String(item._id) === String(filter._id));
      if (!submission) return Promise.resolve({ matchedCount: 0 });
      for (const [path, value] of Object.entries(update.$set || {})) {
        const parts = path.split('.');
        let target = submission;
        while (parts.length > 1) target = target[parts.shift()];
        target[parts[0]] = value;
      }
      return Promise.resolve({ matchedCount: 1 });
    }

    static deleteOne(filter) {
      const index = submissions.findIndex((item) => String(item._id) === String(filter._id));
      if (index >= 0) submissions.splice(index, 1);
      return Promise.resolve({ deletedCount: index >= 0 ? 1 : 0 });
    }
  }

  class MemoryAttempt {
    static updateOne(filter, update, options) {
      const key = counterKey(filter);
      if (!counters.has(key) && options?.upsert) {
        counters.set(key, {
          ...filter,
          submissionCount: update.$setOnInsert.submissionCount,
          reservedSubmissionIds: [],
        });
      }
      return Promise.resolve({});
    }

    static findOne(filter) {
      return query(() => {
        const counter = counters.get(counterKey(filter));
        if (filter.reservedSubmissionIds) {
          return counter?.reservedSubmissionIds.some((id) => id.equals(filter.reservedSubmissionIds))
            ? counter
            : null;
        }
        return counter || null;
      });
    }

    static async findOneAndUpdate(filter, update) {
      const counter = counters.get(counterKey(filter));
      const id = update.$addToSet.reservedSubmissionIds;
      if (!counter || counter.submissionCount >= filter.submissionCount.$lt
          || counter.reservedSubmissionIds.some((item) => item.equals(id))) return null;
      counter.submissionCount += update.$inc.submissionCount;
      counter.reservedSubmissionIds.push(id);
      return counter;
    }
  }

  const challengeModel = {
    findById: () => query(() => challenge),
  };
  return { MemorySubmission, MemoryAttempt, challengeModel, submissions, counters };
};

const makeExecutionService = () => ({
  languageService: { getLanguage: () => ({ judge0Id: 63 }) },
  getChallengeLimits: () => ({
    cpuTimeLimit: 2,
    wallTimeLimit: 5,
    memoryLimitKb: 131072,
    maxOutputBytes: 1024,
    maxSourceCodeBytes: 100,
  }),
  validateSourceCode: () => {},
  comparator: compareOutput,
  executeBatch: async ({ testCases, onToken }) => {
    for (const [index] of testCases.entries()) await onToken(index, `token-${index}`);
    return [
      { status: 'completed', result: { stdout: 'visible output\n', runtimeMs: 2, memoryKb: 512 } },
      { status: 'completed', result: { stdout: 'public output', runtimeMs: 3, memoryKb: 768 } },
      { status: 'completed', result: { stdout: 'wrong hidden output', runtimeMs: 4, memoryKb: 1024 } },
    ];
  },
});

describe('Official challenge submission workflow', () => {
  test('creates an idempotent pending record and atomically enforces the attempt limit', async () => {
    const challenge = makeChallenge(1);
    const studentId = new mongoose.Types.ObjectId();
    const models = createMemoryModels(challenge);
    const service = new CodeSubmissionService({
      executionService: makeExecutionService(),
      submissionModel: models.MemorySubmission,
      challengeModel: models.challengeModel,
      attemptModel: models.MemoryAttempt,
    });
    service.wake = () => {};
    const request = {
      challengeId: challenge._id,
      studentId,
      language: 'javascript',
      sourceCode: 'console.log("result")',
      idempotencyKey: 'submission-key-001',
    };

    const first = await service.submit(request);
    const retry = await service.submit(request);
    assert.equal(first.status, 'pending');
    assert.equal(String(retry._id), String(first._id));
    assert.equal(models.submissions.length, 1);
    assert.equal(models.counters.values().next().value.submissionCount, 1);
    assert.equal(JSON.stringify(first).includes('private hidden input'), false);
    assert.equal(JSON.stringify(first).includes('private hidden output'), false);

    await assert.rejects(
      service.submit({ ...request, sourceCode: 'console.log("different")' }),
      { code: 'IDEMPOTENCY_KEY_CONFLICT', statusCode: 409 }
    );
    await assert.rejects(
      service.submit({ ...request, idempotencyKey: 'submission-key-002' }),
      { code: 'SUBMISSION_LIMIT_REACHED', statusCode: 429 }
    );
    assert.equal(models.submissions.length, 1);
  });

  test('evaluates sample, public, and hidden tests without persisting or returning hidden output', async () => {
    const challenge = makeChallenge();
    const studentId = new mongoose.Types.ObjectId();
    const models = createMemoryModels(challenge);
    const updates = [];
    const executionService = makeExecutionService();
    const originalUpdate = models.MemorySubmission.updateOne;
    models.MemorySubmission.updateOne = async (...args) => {
      if (args[1]?.$set?.status) updates.push(args[1].$set);
      return originalUpdate(...args);
    };
    const service = new CodeSubmissionService({
      executionService,
      submissionModel: models.MemorySubmission,
      challengeModel: models.challengeModel,
      attemptModel: models.MemoryAttempt,
      workerId: 'test-worker',
    });
    const submission = {
      _id: new mongoose.Types.ObjectId(),
      challengeId: challenge._id,
      studentId,
      language: 'javascript',
      code: 'console.log("result")',
      status: 'evaluating',
      workerId: 'test-worker',
      evaluationPoints: 100,
      evaluationLimits: executionService.getChallengeLimits(challenge),
      evaluationCases: [
        { testCaseId: new mongoose.Types.ObjectId(), visibility: 'sample', expectedOutput: 'visible output\n', points: 1, comparison: { mode: 'exact' }, input: 'sample private input' },
        { testCaseId: new mongoose.Types.ObjectId(), visibility: 'public', expectedOutput: 'public output', points: 1, comparison: { mode: 'exact' }, input: 'public private input' },
        { testCaseId: new mongoose.Types.ObjectId(), visibility: 'hidden', expectedOutput: 'private expected value', points: 2, comparison: { mode: 'exact' }, input: 'private hidden input' },
      ],
    };

    models.submissions.push(submission);
    await service.process(submission);
    const finalResult = updates.find(({ status }) => status === 'wrong_answer');
    assert.ok(finalResult);
    assert.equal(finalResult.passedTests, 2);
    assert.equal(finalResult.totalTests, 3);
    assert.equal(finalResult.pointsAwarded, 50);
    assert.deepEqual(finalResult.testResults.map(({ status }) => status), [
      'accepted',
      'accepted',
      'wrong_answer',
    ]);
    assert.equal(JSON.stringify(finalResult).includes('private hidden input'), false);
    assert.equal(JSON.stringify(finalResult).includes('private expected value'), false);
    assert.equal(JSON.stringify(finalResult).includes('wrong hidden output'), false);
    assert.deepEqual(finalResult.evaluationCases, []);

    const historyRecord = await service.getForStudent(submission._id, studentId);
    const hiddenResult = historyRecord.testResults.find(({ testNumber }) => testNumber === 3);
    assert.deepEqual(Object.keys(hiddenResult).sort(), ['passed', 'status', 'testCaseId', 'testNumber']);
  });
});
