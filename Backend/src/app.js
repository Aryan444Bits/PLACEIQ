import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import env from './config/env.js';
import corsOptions from './config/cors.js';
import apiRouter from './routes/api.router.js';
import healthRouter from './routes/health.router.js';
import { notFound, errorHandler } from './middleware/error.middleware.js';

const app = express();

app.use(cors(corsOptions));

if (!env.isTest) {
  app.use(morgan(env.isProduction ? 'combined' : 'dev'));
}

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to CareerSync AI Backend',
    data: {
      service: 'CareerSync AI Backend API',
      status: 'active',
      endpoints: {
        health: '/health',
        apiV1: env.API_PREFIX,
        apiV1Health: `${env.API_PREFIX}/health`,
      },
    },
  });
});

app.use('/health', healthRouter);
app.use(env.API_PREFIX, apiRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
