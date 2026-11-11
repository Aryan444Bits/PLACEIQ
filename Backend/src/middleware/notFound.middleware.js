import { ApiError } from '../utils/apiError.js';

export const notFoundMiddleware = (req, res, next) => {
  next(
    ApiError.notFound(
      `Cannot ${req.method} ${req.originalUrl} - Route not found`,
      'ROUTE_NOT_FOUND'
    )
  );
};

export default notFoundMiddleware;

