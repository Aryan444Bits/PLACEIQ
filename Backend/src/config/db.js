import env from './env.js';

/**
 * Database connection configuration placeholder.
 * Mongoose connection logic will be established when models and data persistence are enabled.
 */
export const connectDB = async () => {
  if (!env.MONGO_URI) {
    console.warn('⚠️ MONGO_URI is not defined in environment variables.');
    return;
  }
  console.log(`ℹ️ Database target configured: ${env.MONGO_URI}`);
};

export default connectDB;

