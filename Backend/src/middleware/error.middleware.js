import env from '../config/env.js';
import { errorResponse } from '../utils/apiResponse.js';

export const errorMiddleware = (err, req, res, next) => {
  // If headers already sent, delegate to Express default handler
  if (res.headersSent) {
    return next(err);
  }

  // Handle CORS errors
  if (err.message && err.message.startsWith('CORS blocked')) {
    return errorResponse(
      res,
      err.message,
      'CORS_ORIGIN_NOT_ALLOWED',
      403,
      null,
      env.isDevelopment ? err.stack : null
    );
  }

  // Handle JSON parse errors from body-parser
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return errorResponse(
      res,
      'Invalid JSON payload in request body',
      'INVALID_JSON',
      400,
      null,
      env.isDevelopment ? err.stack : null
    );
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';
  const code = err.code || 'INTERNAL_SERVER_ERROR';
  const details = err.details || null;
  const stack = env.isDevelopment ? err.stack : null;

  return errorResponse(res, message, code, statusCode, details, stack);
};

export default errorMiddleware;

