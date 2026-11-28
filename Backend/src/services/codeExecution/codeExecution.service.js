import env from '../../config/env.js';
import ApiError from '../../utils/apiError.js';
import Judge0Provider from './providers/judge0.provider.js';
import { LanguageService } from './language.service.js';
import { isTerminalStatus, normalizeResult } from './resultNormalizer.js';
import { compareOutput } from './outputComparator.js';

const sleep = (duration) => new Promise((resolve) => setTimeout(resolve, duration));

const logProviderFailure = (operation, error) => {
  const reason = error instanceof Error ? (error.code || error.message) : 'unknown provider error';
  console.error(`Judge0 ${operation} failed:`, reason);
};

export class CodeExecutionService {
  constructor({
    provider = new Judge0Provider(),
    languageService = new LanguageService(provider),
    config = env,
  } = {}) {
    this.provider = provider;
    this.languageService = languageService;
    this.config = config;
    this.activeExecutions = 0;
    this.comparator = compareOutput;
  }

  getChallengeLimits(challenge) {
    const challengeCpuSeconds = Number(challenge.timeLimitMs || 2000) / 1000;
    return {
      cpuTimeLimit: Math.min(this.config.CODE_EXECUTION_CPU_TIME_LIMIT, Math.max(0.1, challengeCpuSeconds)),
      wallTimeLimit: Math.min(
        this.config.CODE_EXECUTION_WALL_TIME_LIMIT,
        Math.max(1, challengeCpuSeconds + 1)
      ),
      memoryLimitKb: Math.min(
        this.config.CODE_EXECUTION_MEMORY_LIMIT_KB,
        Number(challenge.memoryLimitMb || 128) * 1024
      ),
      maxOutputBytes: this.config.CODE_EXECUTION_MAX_OUTPUT_BYTES,
      maxSourceCodeBytes: Math.min(
        this.config.CODE_EXECUTION_MAX_SOURCE_CODE_BYTES,
        Number(challenge.maxSourceCodeSizeBytes || this.config.CODE_EXECUTION_MAX_SOURCE_CODE_BYTES)
      ),
    };
  }

  validateSourceCode(sourceCode, maxSourceCodeBytes = this.config.CODE_EXECUTION_MAX_SOURCE_CODE_BYTES) {
    if (typeof sourceCode !== 'string' || !sourceCode.trim()) {
      throw ApiError.badRequest('Source code is required.', 'INVALID_SOURCE_CODE');
    }
    if (Buffer.byteLength(sourceCode, 'utf8') > maxSourceCodeBytes) {
      throw ApiError.badRequest('Source code exceeds the maximum allowed size.', 'SOURCE_CODE_TOO_LARGE');
    }
  }

  async execute({ language, sourceCode, stdin = '', limits = null }) {
    const languageInfo = this.languageService.getLanguage(language);
    this.validateSourceCode(sourceCode, limits?.maxSourceCodeBytes);
    if (typeof stdin !== 'string' || Buffer.byteLength(stdin, 'utf8') > 10000) {
      throw ApiError.badRequest('Standard input must be a string of at most 10000 bytes.', 'INVALID_STANDARD_INPUT');
    }
    if (this.activeExecutions >= this.config.CODE_EXECUTION_MAX_CONCURRENCY) {
      throw new ApiError(503, 'Code execution queue is full. Please try again shortly.', 'EXECUTION_QUEUE_FULL');
    }

    this.activeExecutions += 1;
    try {
      const executionLimits = limits || {
        cpuTimeLimit: this.config.CODE_EXECUTION_CPU_TIME_LIMIT,
        wallTimeLimit: this.config.CODE_EXECUTION_WALL_TIME_LIMIT,
        memoryLimitKb: this.config.CODE_EXECUTION_MEMORY_LIMIT_KB,
        maxOutputBytes: this.config.CODE_EXECUTION_MAX_OUTPUT_BYTES,
      };
      const token = await this.provider.submit({
        languageId: languageInfo.judge0Id,
        sourceCode,
        stdin,
        limits: executionLimits,
      });
      if (typeof token !== 'string' || !token.trim()) {
        throw new ApiError(502, 'Code execution provider did not return a submission token.', 'MISSING_PROVIDER_TOKEN');
      }

      const deadline = Date.now() + this.config.CODE_EXECUTION_POLL_TIMEOUT_MS;
      while (Date.now() < deadline) {
        await sleep(Math.min(
          this.config.CODE_EXECUTION_POLL_INTERVAL_MS,
          Math.max(0, deadline - Date.now())
        ));
        const result = await this.provider.getSubmission(token, { deadline });
        if (!result || typeof result !== 'object' || !result.status
            || typeof result.status.description !== 'string') {
          throw new ApiError(502, 'Code execution provider returned an invalid result.', 'INVALID_PROVIDER_RESPONSE');
        }
        if (isTerminalStatus(result.status.description)) {
          const normalized = normalizeResult(result, executionLimits.maxOutputBytes);
          if (!normalized) {
            throw new ApiError(502, 'Code execution provider returned an invalid result.', 'INVALID_PROVIDER_RESPONSE');
          }
          return normalized;
        }
        if (!['In Queue', 'Processing'].includes(result.status.description)) {
          throw new ApiError(502, 'Code execution provider returned an unknown status.', 'INVALID_PROVIDER_RESPONSE');
        }
      }

      throw new ApiError(504, 'Code execution did not finish before the polling deadline.', 'EXECUTION_POLL_TIMEOUT');
    } finally {
      this.activeExecutions -= 1;
    }
  }

  async executeBatch({ language, sourceCode, testCases, limits, onToken = async () => {} }) {
    const languageInfo = this.languageService.getLanguage(language);
    this.validateSourceCode(sourceCode, limits.maxSourceCodeBytes);
    if (!Array.isArray(testCases) || testCases.length === 0 || testCases.length > 200) {
      throw ApiError.badRequest('A valid non-empty test-case list is required.', 'INVALID_TEST_CASES');
    }
    if (testCases.some(({ input }) => typeof input !== 'string' || Buffer.byteLength(input, 'utf8') > 10000)) {
      throw ApiError.badRequest('Test-case input must be a string of at most 10000 bytes.', 'INVALID_TEST_CASES');
    }
    if (this.activeExecutions >= this.config.CODE_EXECUTION_MAX_CONCURRENCY) {
      throw new ApiError(503, 'Code execution queue is full. Please try again shortly.', 'EXECUTION_QUEUE_FULL');
    }

    this.activeExecutions += 1;
    try {
      const results = testCases.map(() => null);
      const deadline = Date.now() + this.config.CODE_EXECUTION_POLL_TIMEOUT_MS;

      for (let start = 0; start < testCases.length; start += 20) {
        const chunk = testCases.slice(start, start + 20);
        const newItems = chunk
          .map((testCase, index) => ({ testCase, index: start + index }))
          .filter(({ testCase }) => !testCase.judge0Token);
        if (newItems.length === 0) continue;
        if (Date.now() >= deadline) {
          for (const { index } of newItems) {
            results[index] = { status: 'system_error', result: null };
          }
          continue;
        }

        let tokens;
        try {
          tokens = await this.provider.submitBatch(newItems.map(({ testCase }) => ({
            languageId: languageInfo.judge0Id,
            sourceCode,
            stdin: testCase.input,
            limits,
          })), { deadline });
        } catch (error) {
          logProviderFailure('batch submission', error);
          for (const { index } of newItems) {
            results[index] = { status: 'system_error', result: null };
          }
          continue;
        }
        for (const [index, item] of newItems.entries()) {
          const token = tokens[index]?.token;
          if (token) {
            item.testCase.judge0Token = token;
            await onToken(item.index, token);
          } else {
            results[item.index] = { status: 'system_error', result: null };
          }
        }
      }

      let pending = testCases
        .map((testCase, index) => ({ index, token: testCase.judge0Token }))
        .filter(({ token, index }) => token && !results[index]);

      while (pending.length && Date.now() < deadline) {
        await sleep(Math.min(
          this.config.CODE_EXECUTION_POLL_INTERVAL_MS,
          Math.max(0, deadline - Date.now())
        ));
        const stillPending = [];
        for (let start = 0; start < pending.length; start += 20) {
          const group = pending.slice(start, start + 20);
          let providerResults;
          try {
            providerResults = await this.provider.getSubmissions(group.map(({ token }) => token), { deadline });
          } catch (error) {
            logProviderFailure('batch polling', error);
            for (const { index } of group) {
              results[index] = { status: 'system_error', result: null };
            }
            continue;
          }

          for (const [index, execution] of providerResults.entries()) {
            const caseIndex = group[index].index;
            const description = execution?.status?.description;
            if (isTerminalStatus(description)) {
              const normalized = normalizeResult(execution, limits.maxOutputBytes);
              results[caseIndex] = normalized
                ? { status: normalized.status, result: normalized }
                : { status: 'system_error', result: null };
            } else if (description === 'In Queue' || description === 'Processing') {
              stillPending.push(group[index]);
            } else {
              results[caseIndex] = { status: 'system_error', result: null };
            }
          }
        }
        pending = stillPending;
      }

      for (const { index } of pending) {
        results[index] = { status: 'system_error', result: null };
      }
      return results.map((result) => result || { status: 'system_error', result: null });
    } finally {
      this.activeExecutions -= 1;
    }
  }
}

export const codeExecutionService = new CodeExecutionService();
export default codeExecutionService;
