import mongoose from 'mongoose';

/**
 * MongoDB connection state tracking
 * Allows controllers to check whether the database is available before
 * attempting database-dependent operations.
 */
let isConnected = false;

/**
 * Connect to MongoDB Atlas
 */
const connectDB = async () => {
  const connUri = process.env.MONGO_URI || process.env.MONGODB_URI;

  if (!connUri) {
    console.warn('⚠️ MONGO_URI is not defined in environment variables. Database persistence is disabled.');
    return;
  }

  // Mongoose connection event listeners for clear success/failure logging
  mongoose.connection.on('connected', () => {
    isConnected = true;
    console.log('✅ MongoDB Connected successfully');
  });

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    console.warn('⚠️ MongoDB Disconnected');
  });

  mongoose.connection.on('error', (err) => {
    isConnected = false;
    // Redact credentials from the error message if present
    const safeMessage = err.message.replace(/:[^:@]+@/, ':***@');
    console.error(`❌ MongoDB Connection Error: ${safeMessage}`);
  });

  try {
    await mongoose.connect(connUri, {
      serverSelectionTimeoutMS: 10000, // Fail fast if Atlas is unreachable
      socketTimeoutMS: 45000,
    });
  } catch (error) {
    isConnected = false;
    const safeMessage = error.message.replace(/:[^:@]+@/, ':***@');
    console.error(`❌ MongoDB Connection Error: ${safeMessage}`);
    // Do not exit the process so server can still serve health checks
  }
};

/**
 * Returns whether MongoDB is currently connected.
 */
const isDBConnected = () => isConnected;

export { connectDB, isDBConnected };
export default connectDB;
