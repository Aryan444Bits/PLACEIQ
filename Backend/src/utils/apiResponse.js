/**
 * Standardized API success response helper matching CareerSync AI response specification.
 *
 * Format:
 * {
 *   "success": true,
 *   "message": "...",
 *   "data": { ... }
 * }
 */
export const successResponse = (res, data = null, message = 'OK', statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
};

/**
 * Standardized API error response helper matching CareerSync AI error specification.
 *
 * Format:
 * {
 *   "success": false,
 *   "error": {
 *     "code": "ERROR_CODE",
 *     "message": "Human readable message",
 *     "details": [ ... ]
 *   }
 * }
 */
export const errorResponse = (
  res,
  message = 'An unexpected error occurred',
  code = 'INTERNAL_SERVER_ERROR',
  statusCode = 500,
  details = null,
  stack = null
) => {
  const errorPayload = {
    code,
    message,
  };

  if (details !== null && details !== undefined) {
    errorPayload.details = details;
  }

  if (stack) {
    errorPayload.stack = stack;
  }

  return res.status(statusCode).json({
    success: false,
    error: errorPayload,
  });
};

export default {
  successResponse,
  errorResponse,
};

