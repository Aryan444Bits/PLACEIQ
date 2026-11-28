import env from '../../../config/env.js';
import ApiError from '../../../utils/apiError.js';

const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

const sleep = (duration) => new Promise((resolve) => setTimeout(resolve, duration));

const toJudge0Submission = ({ languageId, sourceCode, stdin, limits }) => ({
  language_id: languageId,
  source_code: sourceCode,
  stdin,
  cpu_time_limit: limits.cpuTimeLimit,
  wall_time_limit: limits.wallTimeLimit,
  memory_limit: limits.memoryLimitKb,
  stack_limit: Math.min(limits.memoryLimitKb, 65536),
  max_processes_and_or_threads: 30,
  max_file_size: Math.ceil(limits.maxOutputBytes / 1024),
  enable_network: false,
});

const RESULT_FIELDS = 'status,stdout,stderr,compile_output,message,time,memory';

export class Judge0Provider {
  constructor({
    baseUrl = env.JUDGE0_BASE_URL,
    apiKey = env.JUDGE0_API_KEY,
    apiHost = env.JUDGE0_API_HOST,
    timeoutMs = env.CODE_EXECUTION_PROVIDER_TIMEOUT_MS,
    retries = 2,
    retryDelayMs = 100,
    fetchImpl = globalThis.fetch,
  } = {}) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.apiKey = apiKey;
    this.apiHost = apiHost;
    this.timeoutMs = timeoutMs;
    this.retries = retries;
    this.retryDelayMs = retryDelayMs;
    this.fetchImpl = fetchImpl;
  }

  async request(path, { method = 'GET', body, deadline } = {}) {
    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      const controller = new AbortController();
      const requestTimeout = deadline
        ? Math.min(this.timeoutMs, Math.max(0, deadline - Date.now()))
        : this.timeoutMs;
      if (requestTimeout === 0) {
        throw new ApiError(504, 'Code execution provider request timed out.', 'JUDGE0_REQUEST_TIMEOUT');
      }
      const timeout = setTimeout(() => controller.abort(), requestTimeout);
      const headers = { Accept: 'application/json' };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (this.apiKey) headers['X-RapidAPI-Key'] = this.apiKey;
      if (this.apiHost) headers['X-RapidAPI-Host'] = this.apiHost;

      try {
        const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });

        if (RETRYABLE_STATUS_CODES.has(response.status)) {
          const canRetry = method === 'GET' || response.status === 429;
          if (canRetry && attempt < this.retries) {
            await sleep(this.retryDelayMs * (2 ** attempt));
            continue;
          }
          const code = response.status === 429 ? 'JUDGE0_RATE_LIMITED' : 'JUDGE0_UNAVAILABLE';
          throw new ApiError(503, 'Code execution service is temporarily unavailable.', code);
        }

        if (response.status === 401 || response.status === 403) {
          throw new ApiError(503, 'Code execution service credentials are invalid.', 'JUDGE0_AUTHENTICATION_FAILED');
        }
        if (!response.ok) {
          throw new ApiError(502, 'Code execution provider rejected the request.', 'JUDGE0_REQUEST_REJECTED');
        }

        try {
          return await response.json();
        } catch {
          throw new ApiError(502, 'Code execution provider returned an invalid response.', 'INVALID_PROVIDER_RESPONSE');
        }
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (method === 'GET' && attempt < this.retries) {
          await sleep(this.retryDelayMs * (2 ** attempt));
          continue;
        }
        const timedOut = error instanceof Error && error.name === 'AbortError';
        throw new ApiError(
          timedOut ? 504 : 503,
          timedOut ? 'Code execution provider request timed out.' : 'Code execution service is unavailable.',
          timedOut ? 'JUDGE0_REQUEST_TIMEOUT' : 'JUDGE0_UNAVAILABLE'
        );
      } finally {
        clearTimeout(timeout);
      }
    }

    throw new ApiError(503, 'Code execution service is unavailable.', 'JUDGE0_UNAVAILABLE');
  }

  getLanguages() {
    return this.request('/languages');
  }

  async submit({ languageId, sourceCode, stdin, limits }) {
    const result = await this.request('/submissions?base64_encoded=false&wait=false', {
      method: 'POST',
      body: toJudge0Submission({ languageId, sourceCode, stdin, limits }),
    });

    if (!result || typeof result.token !== 'string' || !result.token.trim()) {
      throw new ApiError(502, 'Code execution provider did not return a submission token.', 'MISSING_PROVIDER_TOKEN');
    }
    return result.token;
  }

  async submitBatch(submissions, { deadline } = {}) {
    const result = await this.request('/submissions/batch?base64_encoded=false&wait=false', {
      method: 'POST',
      body: { submissions: submissions.map(toJudge0Submission) },
      deadline,
    });
    if (!Array.isArray(result) || result.length !== submissions.length) {
      throw new ApiError(502, 'Code execution provider returned an invalid batch response.', 'INVALID_PROVIDER_RESPONSE');
    }
    return result.map((submission) => ({
      token: typeof submission?.token === 'string' && submission.token.trim()
        ? submission.token
        : null,
    }));
  }

  getSubmission(token, { deadline } = {}) {
    return this.request(`/submissions/${encodeURIComponent(token)}?base64_encoded=false&fields=${RESULT_FIELDS}`, {
      deadline,
    });
  }

  async getSubmissions(tokens, { deadline } = {}) {
    const result = await this.request(
      `/submissions/batch?tokens=${encodeURIComponent(tokens.join(','))}&base64_encoded=false&fields=${RESULT_FIELDS}`,
      { deadline }
    );
    const submissions = Array.isArray(result) ? result : result?.submissions;
    if (!Array.isArray(submissions) || submissions.length !== tokens.length) {
      throw new ApiError(502, 'Code execution provider returned an invalid batch result.', 'INVALID_PROVIDER_RESPONSE');
    }
    return submissions;
  }
}

export default Judge0Provider;
