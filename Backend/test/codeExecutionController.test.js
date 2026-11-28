import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import CodingChallenge from '../src/models/codingChallenge.model.js';
import { codeExecutionService } from '../src/services/codeExecution/codeExecution.service.js';
import { runChallengeCode } from '../src/controllers/codeExecution.controller.js';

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

const stubMethod = (object, method, replacement) => {
  const original = object[method];
  object[method] = replacement;
  return () => { object[method] = original; };
};

describe('Run Code controller', () => {
  test('runs selected sample or custom input and never accepts hidden test case IDs', async () => {
    const challenge = new CodingChallenge({
      title: 'Run test',
      slug: 'run-test',
      description: 'Challenge description',
      problemStatement: 'Print the result.',
      difficulty: 'easy',
      topic: 'Testing',
      supportedLanguages: ['javascript'],
      status: 'published',
      isActive: true,
      sampleTestCases: [{ input: 'sample input', expectedOutput: 'sample output', visibility: 'sample' }],
      publicTestCases: [{ input: 'public secret', expectedOutput: 'public output', visibility: 'public' }],
      testCases: [{ input: 'hidden secret', expectedOutput: 'hidden output', visibility: 'hidden' }],
    });
    const calls = [];
    const restoreFindById = stubMethod(CodingChallenge, 'findById', () => ({
      select() { return this; },
      then(resolve) { return Promise.resolve(challenge).then(resolve); },
    }));
    const restoreExecute = stubMethod(codeExecutionService, 'execute', async (input) => {
      calls.push(input);
      return { status: 'completed', stdout: 'ok\n', stderr: '', compileOutput: '' };
    });

    try {
      const sampleId = challenge.sampleTestCases[0]._id.toString();
      const sampleResponse = mockResponse();
      await runChallengeCode({
        params: { id: challenge._id.toString() },
        body: {
          language: 'javascript',
          sourceCode: 'console.log("ok")',
          inputMode: 'sample',
          sampleTestCaseId: sampleId,
        },
      }, sampleResponse, (error) => { throw error; });

      assert.equal(sampleResponse.statusCode, 200);
      assert.equal(calls[0].stdin, 'sample input');
      assert.equal(JSON.stringify(sampleResponse.payload).includes('hidden secret'), false);

      const hiddenId = challenge.testCases[0]._id.toString();
      const hiddenResponse = mockResponse();
      await runChallengeCode({
        params: { id: challenge._id.toString() },
        body: {
          language: 'javascript',
          sourceCode: 'console.log("ok")',
          inputMode: 'sample',
          sampleTestCaseId: hiddenId,
        },
      }, hiddenResponse, (error) => { throw error; });
      assert.equal(hiddenResponse.statusCode, 404);
      assert.equal(calls.length, 1);

      const customResponse = mockResponse();
      await runChallengeCode({
        params: { id: challenge._id.toString() },
        body: {
          language: 'javascript',
          sourceCode: 'console.log("ok")',
          inputMode: 'custom',
          stdin: 'controlled input',
        },
      }, customResponse, (error) => { throw error; });
      assert.equal(customResponse.statusCode, 200);
      assert.equal(calls[1].stdin, 'controlled input');
    } finally {
      restoreFindById();
      restoreExecute();
    }
  });
});
