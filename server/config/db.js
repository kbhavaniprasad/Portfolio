import mongoose from 'mongoose';

/**
 * MongoDB connection state tracking
 * Allows controllers to check whether the database is available before
 * attempting database-dependent operations.
 */
let isConnected = false;
let connectionPromise = null;
let listenersRegistered = false;
const CONTACT_DATABASE = 'Portfolio';
const CONTACT_COLLECTION = 'contacts';

const getSafeErrorCode = (error) => {
  const pending = [error];
  const seen = new Set();
  while (pending.length) {
    const current = pending.shift();
    if (!current || typeof current !== 'object' || seen.has(current)) continue;
    seen.add(current);
    if (typeof current.code === 'string' || typeof current.code === 'number') return String(current.code);
    if (current.cause) pending.push(current.cause);
    if (current.reason) {
      pending.push(current.reason);
      const servers = current.reason.servers;
      if (servers && typeof servers.values === 'function') {
        for (const server of servers.values()) if (server.error) pending.push(server.error);
      }
    }
  }
  return 'unavailable';
};

const logConnectionFailure = (error) => {
  console.error(`MongoDB connection failed; error type: ${error?.name || 'Error'}; code: ${getSafeErrorCode(error)}.`);
};

/**
 * Connect to MongoDB Atlas
 */
const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    isConnected = true;
    return true;
  }
  if (connectionPromise) return connectionPromise;

  const connUri = process.env.MONGO_URI;

  if (!connUri) {
    console.error('MONGO_URI is not configured; contact submissions will return 503 until it is set.');
    return false;
  }

  if (!listenersRegistered) {
    mongoose.connection.on('connected', () => {
      isConnected = true;
      if (!connectionPromise) {
        console.log(`MongoDB reconnected successfully; database: ${mongoose.connection.name}; collection: ${CONTACT_COLLECTION}.`);
      }
    });
    mongoose.connection.on('disconnected', () => {
      const wasConnected = isConnected;
      isConnected = false;
      if (wasConnected) console.warn('MongoDB disconnected from the active database.');
    });
    // A failed initial connect is logged once by the catch below. This listener
    // reports later connection errors without duplicating that initial error.
    mongoose.connection.on('error', (error) => {
      if (isConnected) logConnectionFailure(error);
    });
    listenersRegistered = true;
  }

  connectionPromise = (async () => {
    try {
      await mongoose.connect(connUri, {
        dbName: CONTACT_DATABASE,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000
      });
      isConnected = true;
      console.log(`MongoDB connected successfully; database: ${mongoose.connection.name}; collection: ${CONTACT_COLLECTION}.`);
      return true;
    } catch (error) {
      isConnected = false;
      logConnectionFailure(error);
      return false;
    } finally {
      connectionPromise = null;
    }
  })();
  return connectionPromise;
};

/**
 * Returns whether MongoDB is currently connected.
 */
const isDBConnected = () => isConnected && mongoose.connection.readyState === 1;

export { connectDB, isDBConnected };
export default connectDB;
