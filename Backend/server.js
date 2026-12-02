import { createServer } from 'node:http';
import app from './src/app.js';
import env from './src/config/env.js';
import connectDB from './src/config/db.js';
import {
  publishDueChallenges,
  startChallengeScheduler,
  stopChallengeScheduler,
} from './src/services/challengeScheduler.service.js';
import codeSubmissionService from './src/services/codeExecution/codeSubmission.service.js';
import mockInterviewService from './src/services/mockInterview.service.js';
import candidateMatchingService from './src/services/candidateMatching.service.js';
import { attachInterviewSockets } from './src/socket/interviewSocket.js';
import { setNotificationSocketServer } from './src/services/notification.service.js';

const PORT = env.PORT || 5000;

const server = createServer(app);
export const io = attachInterviewSockets(server);
setNotificationSocketServer(io);

// Connect to MongoDB
connectDB().then(async (connection) => {
  if (!connection) return;
  await mockInterviewService.recoverPending()
    .catch((error) => console.error('Interview recovery failed:', error));
  candidateMatchingService.startWorker();
  publishDueChallenges()
    .catch((error) => console.error('Initial challenge schedule update failed:', error))
    .finally(() => {
      startChallengeScheduler();
      codeSubmissionService.startRecovery();
    });
});

server.listen(PORT, () => {
  console.log(`Server running in ${env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Please select a different port or free port ${PORT}.`);
  } else {
    console.error('Server failed to start:', err.message);
  }
  process.exit(1);
});

const handleShutdown = (signal) => {
  console.log(`Received ${signal}. Shutting down server...`);
  candidateMatchingService.stopWorker();
  stopChallengeScheduler();
  io.close(() => {
    console.log('Server shut down successfully.');
    process.exit(0);
  });

  const forceTimer = setTimeout(() => {
    console.error('Forced shutdown after timeout.');
    process.exit(1);
  }, 10000);
  forceTimer.unref();
};

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

export default server;
