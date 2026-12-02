import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import CodingChallenge from '../src/models/codingChallenge.model.js';
import { authorize } from '../src/middleware/auth.middleware.js';
import {
  createChallenge,
  addTestCase,
  deleteTestCase,
  getPublicChallenge,
  updateChallenge,
  updateTestCase,
} from '../src/controllers/challenge.controller.js';
import { validateChallengeInput, validateTestCaseInput } from '../src/validators/challenge.validator.js';
import { publishDueChallenges } from '../src/services/challengeScheduler.service.js';

const mockResponse = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.payload = payload;
    return this;
  },
});

const validInput = (overrides = {}) => ({
  title: 'Two Sum',
  description: 'Find two values that sum to the target.',
  problemStatement: 'Return the indices of the two values.',
  difficulty: 'easy',
  topic: 'Arrays',
  supportedLanguages: ['javascript', 'python'],
  starterCode: [{ language: 'javascript', template: 'function solve() {}' }],
  testCases: [
    { input: '', expectedOutput: '0 1\n', visibility: 'sample' },
    { input: '2 7\n', expectedOutput: '0 1\n', visibility: 'public' },
    { input: '5 8\n', expectedOutput: '2 3\n', visibility: 'hidden' },
  ],
  ...overrides,
});

const stubMethod = (object, method, replacement) => {
  const original = object[method];
  object[method] = replacement;
  return () => { object[method] = original; };
};

describe('Challenge authoring and test-case protections', () => {
  test('validates test-case content and limits while accepting empty and multiline values', () => {
    const valid = validateChallengeInput(validInput());
    assert.equal(valid.isValid, true);
    assert.equal(valid.sanitized.testCases[0].input, '');
    assert.equal(valid.sanitized.testCases[0].expectedOutput, '0 1\n');

    const oversizedCase = validateTestCaseInput({
      input: 'x'.repeat(10001),
      expectedOutput: '',
      visibility: 'hidden',
    });
    assert.equal(oversizedCase.isValid, false);

    const invalidTolerance = validateTestCaseInput({
      input: '',
      expectedOutput: '',
      visibility: 'sample',
      comparison: { mode: 'exact', absoluteTolerance: 0.1, relativeTolerance: 0 },
    });
    assert.equal(invalidTolerance.isValid, false);

    const tooManyCases = validateChallengeInput(validInput({
      testCases: Array.from({ length: 201 }, () => ({
        input: '',
        expectedOutput: '',
        visibility: 'hidden',
      })),
    }));
    assert.equal(tooManyCases.isValid, false);
  });

  test('schema persists case comparison and visibility with test suites excluded by default', async () => {
    const cases = validInput().testCases;
    const challenge = new CodingChallenge({
      ...validInput(),
      sampleTestCases: [cases[0]],
      publicTestCases: [cases[1]],
      testCases: [cases[2]],
      slug: 'two-sum',
    });
    await challenge.validate();
    assert.equal(CodingChallenge.schema.path('testCases').options.select, false);
    assert.equal(CodingChallenge.schema.path('publicTestCases').options.select, false);
    assert.equal(challenge.sampleTestCases[0].input, '');
    assert.equal(challenge.testCases[0].visibility, 'hidden');
    assert.equal(challenge.sampleTestCases[0].comparison.mode, 'exact');
  });

  test('creates challenges and partitions sample, public, and hidden cases', async () => {
    const restoreSave = stubMethod(CodingChallenge.prototype, 'save', async function () {
      return this;
    });
    try {
      const req = {
        user: { _id: new mongoose.Types.ObjectId() },
        body: validInput({ status: 'published' }),
      };
      const res = mockResponse();
      await createChallenge(req, res, (error) => { throw error; });

      const { challenge } = res.payload.data;
      assert.equal(res.statusCode, 201);
      assert.equal(challenge.status, 'published');
      assert.equal(challenge.isActive, true);
      assert.equal(challenge.sampleTestCases.length, 1);
      assert.equal(challenge.publicTestCases.length, 1);
      assert.equal(challenge.testCases.length, 1);
      assert.equal(challenge.testCases[0].expectedOutput, '2 3\n');
    } finally {
      restoreSave();
    }
  });

  test('updates fields and schedules future publication without making it active', async () => {
    const challenge = new CodingChallenge({
      ...validInput(),
      slug: 'two-sum',
    });
    const restoreFindById = stubMethod(CodingChallenge, 'findById', () => ({
      select: async () => challenge,
    }));
    const restoreSave = stubMethod(CodingChallenge.prototype, 'save', async function () {
      return this;
    });
    try {
      const startDate = new Date(Date.now() + 60_000).toISOString();
      const res = mockResponse();
      await updateChallenge({
        params: { id: challenge._id.toString() },
        body: { title: 'Updated challenge', status: 'scheduled', startDate },
      }, res, (error) => { throw error; });

      assert.equal(res.statusCode, 200);
      assert.equal(challenge.title, 'Updated challenge');
      assert.equal(challenge.status, 'scheduled');
      assert.equal(challenge.isActive, false);
    } finally {
      restoreFindById();
      restoreSave();
    }
  });

  test('adds, updates, and deletes test cases through management operations', async () => {
    const cases = validInput().testCases;
    const challenge = new CodingChallenge({
      ...validInput(),
      sampleTestCases: [cases[0]],
      publicTestCases: [cases[1]],
      testCases: [cases[2]],
      slug: 'two-sum',
    });
    const restoreFindById = stubMethod(CodingChallenge, 'findById', () => ({
      select: async () => challenge,
    }));
    const restoreSave = stubMethod(CodingChallenge.prototype, 'save', async function () {
      return this;
    });
    try {
      const req = {
        params: { id: challenge._id.toString() },
        body: { input: '', expectedOutput: 'line 1\nline 2\n', visibility: 'hidden' },
      };
      const added = mockResponse();
      await addTestCase(req, added, (error) => { throw error; });
      assert.equal(added.statusCode, 201);
      assert.equal(challenge.testCases.length, 2);
      const testCaseId = challenge.testCases[1]._id.toString();

      const updated = mockResponse();
      await updateTestCase({
        params: { id: challenge._id.toString(), caseId: testCaseId },
        body: {
          input: '1\n2\n',
          expectedOutput: '',
          visibility: 'hidden',
          comparison: { mode: 'numeric', absoluteTolerance: 0.001, relativeTolerance: 0 },
        },
      }, updated, (error) => { throw error; });
      assert.equal(updated.statusCode, 200);
      assert.equal(challenge.testCases.id(testCaseId).input, '1\n2\n');
      assert.equal(challenge.testCases.id(testCaseId).expectedOutput, '');

      const deleted = mockResponse();
      await deleteTestCase({
        params: { id: challenge._id.toString(), caseId: testCaseId },
      }, deleted, (error) => { throw error; });
      assert.equal(deleted.statusCode, 200);
      assert.equal(challenge.testCases.length, 1);
    } finally {
      restoreFindById();
      restoreSave();
    }
  });

  test('only administrators and coordinators are authorized to manage challenges', () => {
    for (const role of ['student', 'recruiter']) {
      const req = { user: { role } };
      const res = mockResponse();
      let nextCalled = false;
      authorize('admin', 'coordinator')(req, res, () => { nextCalled = true; });
      assert.equal(res.statusCode, 403);
      assert.equal(nextCalled, false);
    }

    for (const role of ['admin', 'coordinator']) {
      const req = { user: { role } };
      const res = mockResponse();
      let nextCalled = false;
      authorize('admin', 'coordinator')(req, res, () => { nextCalled = true; });
      assert.equal(nextCalled, true);
    }
  });

  test('public challenge response contains only sample and public cases', async () => {
    const mockChallenge = {
      toObject: () => ({
        _id: new mongoose.Types.ObjectId(),
        title: 'Two Sum',
        slug: 'two-sum',
        description: 'Description',
        problemStatement: 'Problem',
        difficulty: 'easy',
        topic: 'Arrays',
        tags: [],
        constraints: '',
        inputFormat: '',
        outputFormat: '',
        supportedLanguages: ['javascript'],
        starterCode: [],
        sampleTestCases: [{ input: 'sample in', expectedOutput: 'sample out', visibility: 'sample' }],
        publicTestCases: [{ input: 'public in', expectedOutput: 'public out', visibility: 'public' }],
        testCases: [{ input: 'secret in', expectedOutput: 'secret out', visibility: 'hidden' }],
        status: 'published',
      }),
    };
    const restoreFindOne = stubMethod(CodingChallenge, 'findOne', () => ({
      select() { return this; },
      then(resolve) { return Promise.resolve(mockChallenge).then(resolve); },
    }));
    try {
      const res = mockResponse();
      await getPublicChallenge({ params: { slug: 'two-sum' } }, res, (error) => { throw error; });
      const responseJson = JSON.stringify(res.payload);
      assert.equal(responseJson.includes('sample out'), true);
      assert.equal(responseJson.includes('public out'), true);
      assert.equal(responseJson.includes('secret in'), false);
      assert.equal(responseJson.includes('secret out'), false);
      assert.equal(res.payload.data.challenge.testCases.length, 2);
    } finally {
      restoreFindOne();
    }
  });

  test('scheduled publication and expiry updates use atomic status transitions', async () => {
    const calls = [];
    const now = new Date('2026-11-27T12:00:00Z');
    const challenges = [1, 2].map((id) => ({
      _id: `challenge-${id}`,
      title: `Challenge ${id}`,
      slug: `challenge-${id}`,
      status: 'scheduled',
      startDate: new Date(now.getTime() - 1000),
      endDate: new Date(now.getTime() + 60_000),
      isActive: false,
    }));
    const challengeModel = {
      find(filter) {
        calls.push({ filter });
        return {
          select: async () => challenges.filter((challenge) => challenge.status === filter.status),
        };
      },
      async findOneAndUpdate(filter, update) {
        calls.push({ filter, update });
        const challenge = challenges.find(({ _id }) => _id === filter._id);
        if (challenge.status !== filter.status) return null;
        Object.assign(challenge, update.$set);
        return challenge;
      },
      async updateMany(filter, update) {
        calls.push({ filter, update });
        return { modifiedCount: 1 };
      },
    };
    const announced = [];
    const counts = await publishDueChallenges(now, {
      challengeModel,
      announce: async (challenge) => announced.push(challenge),
    });

    assert.deepEqual(counts, { publishedCount: 2, expiredCount: 1 });
    assert.equal(calls[0].filter.status, 'scheduled');
    assert.deepEqual(calls[1].update.$set, { status: 'published', isActive: true });
    assert.deepEqual(calls.at(-1).filter.status, { $in: ['published', 'scheduled'] });
    assert.deepEqual(calls.at(-1).update.$set, { status: 'expired', isActive: false });
    assert.equal(announced.length, 2);
  });
});
