import app from './app.js';
import env from './config/env.js';

const PORT = env.PORT;

const server = app.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`🚀 CareerSync AI Backend is running!`);
  console.log(`📡 Environment:       ${env.NODE_ENV}`);
  console.log(`🌐 Server Port:       ${PORT}`);
  console.log(`🔗 Local URL:         http://localhost:${PORT}`);
  console.log(`🩺 Health Check:      http://localhost:${PORT}/health`);
  console.log(`📑 Versioned API:     http://localhost:${PORT}${env.API_PREFIX}`);
  console.log(`🎯 Frontend Origin:   ${env.CLIENT_URL}`);
  console.log(`===============================================`);
});

// Graceful shutdown handling
const handleGracefulShutdown = (signal) => {
  console.log(`\n🛑 Received ${signal}. Shutting down CareerSync AI gracefully...`);
  server.close(() => {
    console.log('✅ HTTP server closed. Process terminated.');
    process.exit(0);
  });

  // Force close if graceful shutdown takes too long
  setTimeout(() => {
    console.error('⚠️ Forcing shutdown after timeout.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason, promise) => {
  console.error('💥 Unhandled Promise Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('💥 Uncaught Exception thrown:', error);
  process.exit(1);
});

export default server;

