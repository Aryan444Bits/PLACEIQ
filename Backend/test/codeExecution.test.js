import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Judge0Provider } from '../src/services/codeExecution/providers/judge0.provider.js';
import {
  LanguageService,
  SUPPORTED_LANGUAGES,
} from '../src/services/codeExecution/language.service.js';
import { CodeExecutionService } from '../src/services/codeExecution/codeExecution.service.js';
import { normalizeResult } from '../src/services/codeExecution/resultNormalizer.js';
import { compareOutput } from '../src/services/codeExecution/outputComparator.js';
import { validateExecutionInput } from '../src/validators/codeExecution.validator.js';

const config = {
  CODE_EXECUTION_CPU_TIME_LIMIT: 2,
  CODE_EXECUTION_WALL_TIME_LIMIT: 5,
  CODE_EXECUTION_MEMORY_LIMIT_KB: 131072,
  CODE_EXECUTION_MAX_SOURCE_CODE_BYTES: 100,
  CODE_EXECUTION_MAX_OUTPUT_BYTES: 1024,
  CODE_EXECUTION_MAX_CONCURRENCY: 1,
  CODE_EXECUTION_POLL_INTERVAL_MS: 1,
  CODE_EXECUTION_POLL_TIMEOUT_MS: 100,
};

describe('Judge0 code execution integration', () => {
  test('compares exact, normalized, multiline, empty, case-insensitive, and tolerant numeric output', () => {
    assert.equal(compareOutput('a  b\nc\n', 'a  b\nc\n', { mode: 'exact' }), true);
    assert.equal(compareOutput('a  b\n', 'a b', { normalizeWhitespace: 'collapse' }), true);
    assert.equal(compareOutput('answer\n', 'answer', { ignoreTrailingNewline: true }), true);
    assert.equal(compareOutput('A\nB', 'a\nb', { caseSensitive: false }), true);
    assert.equal(compareOutput('', '', { mode: 'exact' }), true);
    assert.equal(compareOutput('1.001\n2.0', '1\n2', {
      mode: 'numeric',
      absoluteTolerance: 0.002,
    }), true);
    assert.equal(compareOutput('left right', 'left  right', { mode: 'exact' }), false);
  });

  test('submits only mapped languages with server limits and network disabled', async () => {
    const calls = [];
    const provider = new Judge0Provider({
      baseUrl: 'https://judge0.example',
      apiKey: 'secret-key',
      apiHost: 'judge0.example',
      fetchImpl: async (url, options) => {
        calls.push({ url, options });
        return Response.json({ token: 'provider-token' });
      },
    });

    const programs = {
      javascript: 'console.log("ok");',
      python: 'print("ok")',
      java: 'public class Main { public static void main(String[] args) { System.out.println("ok"); } }',
      cpp: '#include <iostream>\nint main() { std::cout << "ok\\n"; }',
    };
    for (const [language, expectedId] of Object.entries(SUPPORTED_LANGUAGES)) {
      const token = await provider.submit({
        languageId: expectedId.judge0Id,
        sourceCode: programs[language],
        stdin: '',
        limits: {
          cpuTimeLimit: 2,
          wallTimeLimit: 5,
          memoryLimitKb: 131072,
          maxOutputBytes: 1024,
        },
      });
      assert.equal(token, 'provider-token');
    }

    const request = JSON.parse(calls[0].options.body);
    assert.deepEqual(calls.map(({ options }) => JSON.parse(options.body).language_id), [63, 71, 62, 54]);
    assert.equal(request.cpu_time_limit, 2);
    assert.equal(request.wall_time_limit, 5);
    assert.equal(request.memory_limit, 131072);
    assert.equal(request.enable_network, false);
    assert.equal(request.max_processes_and_or_threads, 30);
    assert.equal(calls[0].options.headers['X-RapidAPI-Key'], 'secret-key');
    assert.equal(calls[0].options.headers['X-RapidAPI-Host'], 'judge0.example');
  });

  test('retries rate-limited requests with a bounded delay', async () => {
    let attempts = 0;
    const provider = new Judge0Provider({
      baseUrl: 'https://judge0.example',
      retries: 2,
      retryDelayMs: 0,
      fetchImpl: async () => {
        attempts += 1;
        return attempts < 3
          ? new Response(null, { status: 429 })
          : Response.json([{ id: 63 }]);
      },
    });

    assert.deepEqual(await provider.getLanguages(), [{ id: 63 }]);
    assert.equal(attempts, 3);
  });

  test('unwraps Judge0 batch polling responses', async () => {
    const provider = new Judge0Provider({
      baseUrl: 'https://judge0.example',
      fetchImpl: async () => Response.json({
        submissions: [{ status: { description: 'Processing' } }],
      }),
    });

    const results = await provider.getSubmissions(['provider-token']);
    assert.deepEqual(results, [{ status: { description: 'Processing' } }]);
  });

  test('returns only available languages from the controlled mapping', async () => {
    const service = new LanguageService({
      getLanguages: async () => [
        { id: 63, name: 'provider JavaScript' },
        { id: 9999, name: 'unapproved runtime' },
      ],
    });

    assert.deepEqual(await service.listAvailableLanguages(), [
      { id: 'javascript', name: 'JavaScript (Node.js)' },
    ]);
  });

  test('submits asynchronously, polls to completion, and never returns the provider token', async () => {
    const calls = [];
    const provider = {
      submit: async (submission) => {
        calls.push({ type: 'submit', submission });
        return 'private-provider-token';
      },
      getSubmission: async (token) => {
        calls.push({ type: 'poll', token });
        return calls.filter(({ type }) => type === 'poll').length === 1
          ? { status: { description: 'Processing' } }
          : {
              status: { description: 'Accepted' },
              stdout: 'hello\n',
              stderr: '',
              compile_output: '',
              time: '0.01',
              memory: 1024,
            };
      },
    };
    const service = new CodeExecutionService({
      provider,
      languageService: new LanguageService(provider),
      config,
    });

    const result = await service.execute({
      language: 'python',
      sourceCode: 'print("hello")',
      stdin: '',
    });

    assert.deepEqual(result, {
      status: 'completed',
      stdout: 'hello\n',
      stderr: '',
      compileOutput: '',
      message: null,
      runtimeMs: 10,
      memoryKb: 1024,
      outputTruncated: false,
    });
    assert.equal(calls[0].submission.languageId, 71);
    assert.equal(calls[0].submission.limits.cpuTimeLimit, config.CODE_EXECUTION_CPU_TIME_LIMIT);
    assert.equal(calls[1].token, 'private-provider-token');
    assert.equal(JSON.stringify(result).includes('private-provider-token'), false);
  });

  test('batches test-case runs and persists returned tokens before polling', async () => {
    const submittedBatches = [];
    const polledBatches = [];
    const savedTokens = [];
    const provider = {
      submitBatch: async (submissions) => {
        submittedBatches.push(submissions);
        return submissions.map((submission, index) => ({ token: `token-${index}` }));
      },
      getSubmissions: async (tokens) => {
        polledBatches.push(tokens);
        return tokens.map(() => ({
          status: { description: 'Accepted' },
          stdout: '1\n',
          time: '0.002',
          memory: 512,
        }));
      },
    };
    const service = new CodeExecutionService({
      provider,
      languageService: new LanguageService(provider),
      config,
    });
    const testCases = Array.from({ length: 21 }, (_, index) => ({
      input: `${index}`,
      judge0Token: null,
    }));

    const results = await service.executeBatch({
      language: 'javascript',
      sourceCode: 'console.log(1)',
      testCases,
      limits: {
        cpuTimeLimit: 2,
        wallTimeLimit: 5,
        memoryLimitKb: 131072,
        maxOutputBytes: 1024,
        maxSourceCodeBytes: 100,
      },
      onToken: async (index, token) => savedTokens.push({ index, token }),
    });

    assert.deepEqual(submittedBatches.map((batch) => batch.length), [20, 1]);
    assert.deepEqual(polledBatches.map((batch) => batch.length), [20, 1]);
    assert.equal(savedTokens.length, 21);
    assert.equal(results.every(({ status }) => status === 'completed'), true);
  });

  test('normalizes compilation/runtime limits and truncates oversized output', () => {
    assert.equal(normalizeResult({
      status: { description: 'Compilation Error' },
      compile_output: 'x'.repeat(20),
    }, 5).status, 'compilation_error');
    assert.equal(normalizeResult({
      status: { description: 'Time Limit Exceeded' },
    }, 5).status, 'time_limit_exceeded');
    assert.equal(normalizeResult({
      status: { description: 'Memory Limit Exceeded' },
    }, 5).status, 'memory_limit_exceeded');
    assert.equal(normalizeResult({
      status: { description: 'Runtime Error (NZEC)' },
      stderr: 'x'.repeat(20),
    }, 5).outputTruncated, true);
    const combinedOutput = normalizeResult({
      status: { description: 'Accepted' },
      stdout: '1234',
      stderr: '5678',
    }, 5);
    assert.equal(Buffer.byteLength(combinedOutput.stdout + combinedOutput.stderr), 5);
    assert.equal(combinedOutput.outputTruncated, true);
  });

  test('rejects invalid input and rejects new work when concurrency is full', async () => {
    const invalid = validateExecutionInput({
      language: 'python',
      sourceCode: 'x'.repeat(101),
      studentLimits: { cpuTimeLimit: 999 },
    }, config.CODE_EXECUTION_MAX_SOURCE_CODE_BYTES);
    assert.equal(invalid.isValid, false);

    let releaseSubmission;
    const provider = {
      submit: () => new Promise((resolve) => { releaseSubmission = resolve; }),
      getSubmission: async () => ({ status: { description: 'Accepted' } }),
    };
    const service = new CodeExecutionService({
      provider,
      languageService: new LanguageService(provider),
      config,
    });

    const firstExecution = service.execute({ language: 'javascript', sourceCode: 'console.log(1)' });
    await new Promise((resolve) => setImmediate(resolve));
    await assert.rejects(
      service.execute({ language: 'javascript', sourceCode: 'console.log(2)' }),
      { code: 'EXECUTION_QUEUE_FULL', statusCode: 503 }
    );
    releaseSubmission('first-token');
    await firstExecution;
  });
});
