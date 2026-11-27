import mongoose from 'mongoose';
import env from './env.js';

const connectDB = async () => {
  if (!env.MONGO_URI) {
    console.error('Database Configuration Error: MONGO_URI is not set in environment variables.');
    if (env.isProduction) {
      process.exit(1);
    }
    return null;
  }

  try {
    const conn = await mongoose.connect(env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`Database Connection Error: ${error.message}`);
    if (env.isProduction) {
      process.exit(1);
    }
    return null;
  }
};

export default connectDB;
