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

const getSafeErrorDetails = (error) => {
  const pending = [error];
  const seen = new Set();
  while (pending.length) {
    const current = pending.shift();
    if (!current || typeof current !== 'object' || seen.has(current)) continue;
    seen.add(current);
    if (typeof current.code === 'string' || typeof current.code === 'number') {
      return { code: String(current.code), syscall: current.syscall };
    }
    if (current.cause) pending.push(current.cause);
    if (current.reason) {
      pending.push(current.reason);
      const servers = current.reason.servers;
      if (servers && typeof servers.values === 'function') {
        for (const server of servers.values()) if (server.error) pending.push(server.error);
      }
    }
  }
  return { code: 'unavailable', syscall: undefined };
};

const logConnectionFailure = (error) => {
  const { code, syscall } = getSafeErrorDetails(error);
  console.error(`MongoDB connection failed; error type: ${error?.name || 'Error'}; code: ${code}${syscall ? `; operation: ${syscall}` : ''}.`);
  if (code === 'ECONNREFUSED' && syscall === 'querySrv') {
    console.error('Node.js could not query the MongoDB Atlas SRV record. Check the DNS resolver configured for Node.js; this failure occurs before MongoDB authentication or the Atlas IP access list is checked.');
  } else if (code === '18' || error?.codeName === 'AuthenticationFailed') {
    console.error('MongoDB rejected authentication. Verify the Atlas database username and password, and URL-encode reserved characters in the password.');
  } else if (code === 'ECONNREFUSED') {
    console.error('The MongoDB TCP connection was refused. Verify Atlas cluster availability and outbound network access to TCP port 27017.');
  } else if (error?.name === 'MongooseServerSelectionError') {
    console.error('Mongoose could not select an Atlas server. Check DNS resolution, cluster status, and network access to the Atlas hosts.');
  }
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
    console.error('MONGO_URI is not configured; backend startup requires an Atlas connection string.');
    return false;
  }

  let parsedUri;
  try {
    parsedUri = new URL(connUri);
  } catch {
    console.error('MONGO_URI is not a valid MongoDB connection string.');
    return false;
  }
  if (!['mongodb:', 'mongodb+srv:'].includes(parsedUri.protocol) || !parsedUri.hostname) {
    console.error('MONGO_URI must use mongodb:// or mongodb+srv:// and include a hostname.');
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
        connectTimeoutMS: 10000,
        socketTimeoutMS: 45000
      });
      isConnected = true;
      console.log(`MongoDB Connected successfully; database: ${mongoose.connection.name}; collection: ${CONTACT_COLLECTION}.`);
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
