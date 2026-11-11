import env from '../config/env.js';
import { successResponse } from '../utils/apiResponse.js';

export const getHealth = (req, res) => {
  const healthData = {
    status: 'UP',
    service: 'CareerSync AI Backend',
    version: '1.0.0',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptime: `${process.uptime().toFixed(2)}s`,
    memoryUsage: {
      rss: `${Math.round(process.memoryUsage().rss / 1024 / 1024)}MB`,
      heapUsed: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
    },
  };

  return successResponse(res, healthData, 'CareerSync AI Backend is healthy', 200);
};

export default {
  getHealth,
};

