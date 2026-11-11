import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import env from './config/env.js';
import corsOptions from './config/cors.js';
import apiRouter from './routes/api.router.js';
import healthRouter from './routes/health.router.js';
import notFoundMiddleware from './middleware/notFound.middleware.js';
import errorMiddleware from './middleware/error.middleware.js';
import { successResponse } from './utils/apiResponse.js';

const app = express();

// 1. CORS Configuration
app.use(cors(corsOptions));

// 2. Request Logging
if (!env.isTest) {
  app.use(morgan(env.isProduction ? 'combined' : 'dev'));
}

// 3. Body Parsing Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 4. Root Welcome Route
app.get('/', (req, res) => {
  return successResponse(
    res,
    {
      service: 'CareerSync AI Backend API',
      status: 'active',
      endpoints: {
        health: '/health',
        apiV1: env.API_PREFIX,
        apiV1Health: `${env.API_PREFIX}/health`,
      },
    },
    'Welcome to CareerSync AI Backend'
  );
});

// 5. Global Health Check Route (direct access)
app.use('/health', healthRouter);

// 6. Versioned API Routes (/api/v1)
app.use(env.API_PREFIX, apiRouter);

// 7. 404 Route Not Found Middleware
app.use(notFoundMiddleware);

// 8. Centralized Error Handling Middleware
app.use(errorMiddleware);

export default app;

