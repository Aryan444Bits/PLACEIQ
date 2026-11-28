import env from '../../config/env.js';
import ApiError from '../../utils/apiError.js';
import Judge0Provider from './providers/judge0.provider.js';
import { LanguageService } from './language.service.js';
import { isTerminalStatus, normalizeResult } from './resultNormalizer.js';

const sleep = (duration) => new Promise((resolve) => setTimeout(resolve, duration));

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
  }

  async execute({ language, sourceCode, stdin = '' }) {
    const languageInfo = this.languageService.getLanguage(language);
    if (typeof sourceCode !== 'string' || !sourceCode.trim()) {
      throw ApiError.badRequest('Source code is required.', 'INVALID_SOURCE_CODE');
    }
    if (Buffer.byteLength(sourceCode, 'utf8') > this.config.CODE_EXECUTION_MAX_SOURCE_CODE_BYTES) {
      throw ApiError.badRequest('Source code exceeds the maximum allowed size.', 'SOURCE_CODE_TOO_LARGE');
    }
    if (typeof stdin !== 'string' || Buffer.byteLength(stdin, 'utf8') > 10000) {
      throw ApiError.badRequest('Standard input must be a string of at most 10000 bytes.', 'INVALID_STANDARD_INPUT');
    }
    if (this.activeExecutions >= this.config.CODE_EXECUTION_MAX_CONCURRENCY) {
      throw new ApiError(503, 'Code execution queue is full. Please try again shortly.', 'EXECUTION_QUEUE_FULL');
    }

    this.activeExecutions += 1;
    try {
      const limits = {
        cpuTimeLimit: this.config.CODE_EXECUTION_CPU_TIME_LIMIT,
        wallTimeLimit: this.config.CODE_EXECUTION_WALL_TIME_LIMIT,
        memoryLimitKb: this.config.CODE_EXECUTION_MEMORY_LIMIT_KB,
        maxOutputBytes: this.config.CODE_EXECUTION_MAX_OUTPUT_BYTES,
      };
      const token = await this.provider.submit({
        languageId: languageInfo.judge0Id,
        sourceCode,
        stdin,
        limits,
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
        const result = await this.provider.getSubmission(token);
        if (!result || typeof result !== 'object' || !result.status
            || typeof result.status.description !== 'string') {
          throw new ApiError(502, 'Code execution provider returned an invalid result.', 'INVALID_PROVIDER_RESPONSE');
        }
        if (isTerminalStatus(result.status.description)) {
          const normalized = normalizeResult(result, limits.maxOutputBytes);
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
}

export const codeExecutionService = new CodeExecutionService();
export default codeExecutionService;
