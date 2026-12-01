import dotenv from 'dotenv';

dotenv.config();

const boundedInteger = (value, fallback, min, max) => {
  const parsed = Number.parseInt(value || '', 10);
  return Number.isInteger(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
};

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '5000', 10),
  API_PREFIX: process.env.API_PREFIX || '/api/v1',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  MONGO_URI: process.env.MONGO_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  COORDINATOR_KEY: process.env.COORDINATOR_KEY,
  UPLOAD_DIR: process.env.UPLOAD_DIR || 'uploads',
  MAX_FILE_SIZE: parseInt(process.env.MAX_FILE_SIZE || '5242880', 10), // 5MB default
  IMAGEKIT_PUBLIC_KEY: process.env.IMAGEKIT_PUBLIC_KEY,
  IMAGEKIT_PRIVATE_KEY: process.env.IMAGEKIT_PRIVATE_KEY,
  IMAGEKIT_URL_ENDPOINT: process.env.IMAGEKIT_URL_ENDPOINT,
  IMAGEKIT_FOLDER: process.env.IMAGEKIT_FOLDER || '/careersync/resumes',
  OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
  OPENROUTER_MODEL: process.env.OPENROUTER_MODEL,
  OPENROUTER_BASE_URL: process.env.OPENROUTER_BASE_URL,
  OPENROUTER_TIMEOUT_MS: boundedInteger(process.env.OPENROUTER_TIMEOUT_MS, 20000, 1000, 60000),
  OPENROUTER_MAX_RETRIES: boundedInteger(process.env.OPENROUTER_MAX_RETRIES, 2, 0, 5),
  OPENROUTER_CONTEXT_MAX_CHARS: boundedInteger(process.env.OPENROUTER_CONTEXT_MAX_CHARS, 24000, 4000, 50000),
  OPENROUTER_STREAMING: process.env.OPENROUTER_STREAMING !== 'false',
  CANDIDATE_JD_WEIGHT: boundedInteger(process.env.CANDIDATE_JD_WEIGHT, 60, 0, 100),
  CANDIDATE_PERFORMANCE_WEIGHT: boundedInteger(process.env.CANDIDATE_PERFORMANCE_WEIGHT, 40, 0, 100),
  GITHUB_TOKEN: process.env.GITHUB_TOKEN,
  GITHUB_API_TIMEOUT_MS: boundedInteger(process.env.GITHUB_API_TIMEOUT_MS, 10000, 1000, 60000),
  JUDGE0_BASE_URL: process.env.JUDGE0_BASE_URL || 'https://ce.judge0.com',
  JUDGE0_API_KEY: process.env.JUDGE0_API_KEY,
  JUDGE0_API_HOST: process.env.JUDGE0_API_HOST,
  CODE_EXECUTION_CPU_TIME_LIMIT: boundedInteger(process.env.CODE_EXECUTION_CPU_TIME_LIMIT, 2, 1, 5),
  CODE_EXECUTION_WALL_TIME_LIMIT: boundedInteger(process.env.CODE_EXECUTION_WALL_TIME_LIMIT, 5, 2, 10),
  CODE_EXECUTION_MEMORY_LIMIT_KB: boundedInteger(process.env.CODE_EXECUTION_MEMORY_LIMIT_KB, 131072, 32768, 524288),
  CODE_EXECUTION_MAX_SOURCE_CODE_BYTES: boundedInteger(process.env.CODE_EXECUTION_MAX_SOURCE_CODE_BYTES, 100000, 1, 200000),
  CODE_EXECUTION_MAX_OUTPUT_BYTES: boundedInteger(process.env.CODE_EXECUTION_MAX_OUTPUT_BYTES, 65536, 1024, 262144),
  CODE_EXECUTION_MAX_CONCURRENCY: boundedInteger(process.env.CODE_EXECUTION_MAX_CONCURRENCY, 4, 1, 32),
  CODE_EXECUTION_POLL_INTERVAL_MS: boundedInteger(process.env.CODE_EXECUTION_POLL_INTERVAL_MS, 750, 100, 5000),
  CODE_EXECUTION_POLL_TIMEOUT_MS: boundedInteger(process.env.CODE_EXECUTION_POLL_TIMEOUT_MS, 30000, 1000, 60000),
  CODE_EXECUTION_PROVIDER_TIMEOUT_MS: boundedInteger(process.env.CODE_EXECUTION_PROVIDER_TIMEOUT_MS, 5000, 500, 15000),
  isProduction: process.env.NODE_ENV === 'production',
  isDevelopment: process.env.NODE_ENV === 'development' || !process.env.NODE_ENV,
  isTest: process.env.NODE_ENV === 'test',
};

export default env;
