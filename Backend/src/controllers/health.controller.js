import env from '../config/env.js';

export const getHealth = (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'CareerSync AI Backend is healthy',
    data: {
      status: 'UP',
      service: 'CareerSync AI Backend',
      version: '1.0.0',
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    },
  });
};

export default {
  getHealth,
};
