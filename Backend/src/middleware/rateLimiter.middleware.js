import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

export const loginRateLimiter = env.isTest
  ? (req, res, next) => next() // Skip during test execution to ensure fast test suites
  : rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 10, // Max 10 requests per window
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: 'TOO_MANY_ATTEMPTS',
          message: 'Too many login attempts from this IP. Please try again after 15 minutes.',
        },
      },
    });

export const codeExecutionRateLimiter = env.isTest
  ? (req, res, next) => next()
  : rateLimit({
      windowMs: 60 * 1000,
      max: 20,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: 'EXECUTION_RATE_LIMITED',
          message: 'Too many code execution requests. Please try again later.',
        },
      },
    });

export default loginRateLimiter;
