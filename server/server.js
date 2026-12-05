import './config/env.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import connectDB, { isDBConnected } from './config/db.js';
import contactRoutes from './routes/contactRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

// Initialize Express App
const app = express();

// Render sits behind one trusted proxy. Do not trust arbitrary forwarded headers.
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

// Security HTTP Headers with Helmet
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

// CORS Configuration
const requiredOrigins = [
  'https://portfolio-hazel-ten-ln84rmx6u3.vercel.app',
  'http://localhost:5173'
];
const configuredOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
  .map((origin) => {
    let parsedOrigin;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      throw new Error('CLIENT_URL must contain comma-separated HTTP(S) origins.');
    }

    if (
      !['http:', 'https:'].includes(parsedOrigin.protocol) ||
      parsedOrigin.username ||
      parsedOrigin.password ||
      parsedOrigin.pathname !== '/' ||
      parsedOrigin.search ||
      parsedOrigin.hash
    ) {
      throw new Error('CLIENT_URL must contain comma-separated HTTP(S) origins, without paths or credentials.');
    }
    return parsedOrigin.origin;
  });
const allowedOrigins = new Set([...requiredOrigins, ...configuredOrigins]);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, or Postman)
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin) || (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) {
        return callback(null, true);
      }
      const error = new Error('Origin not allowed by CORS.');
      error.statusCode = 403;
      return callback(error);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204
  })
);

// Request Parsing Middleware
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: true, limit: '20kb' }));

// Health Check Routes
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Portfolio API is running'
  });
});

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Portfolio API is running'
  });
});

app.get('/api/health', (req, res) => {
  const databaseConnected = isDBConnected();
  return res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    message: databaseConnected ? 'Portfolio API is running' : 'Portfolio API is running, but MongoDB is unavailable',
    database: databaseConnected ? 'connected' : 'disconnected',
    databaseName: databaseConnected ? mongoose.connection.name : null,
    uptime: process.uptime()
  });
});

// API Routes
app.use('/api/contact', contactRoutes);

// Error Handling Middleware
app.use(notFoundHandler);
app.use(errorHandler);

// Start Server
const portValue = process.env.PORT || 5000;
const PORT = Number(portValue);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT must be a valid TCP port number.');
}

const startServer = async () => {
  const databaseConnected = await connectDB();
  if (!databaseConnected) {
    console.error('MongoDB is unavailable. The API is starting in degraded mode; contact submissions will return 503.');
  }

  const server = app.listen(PORT, () => {
    console.log(`Portfolio API listening on port ${PORT} [mode: ${process.env.NODE_ENV || 'development'}].`);
  });
  server.on('error', (error) => {
    const code = typeof error.code === 'string' && /^[A-Z0-9_-]{1,40}$/i.test(error.code) ? error.code : 'unavailable';
    console.error(`Portfolio API failed to listen on port ${PORT}; error code: ${code}.`);
    void mongoose.disconnect().catch((disconnectError) => {
      console.error(`MongoDB cleanup failed; error type: ${disconnectError.name || 'Error'}.`);
    }).finally(() => { process.exitCode = 1; });
  });
};

startServer().catch(async (error) => {
  const code = typeof error.code === 'string' && /^[A-Z0-9_-]{1,40}$/i.test(error.code) ? error.code : 'unavailable';
  console.error(`Portfolio API startup failed; error type: ${error.name || 'Error'}; code: ${code}.`);
  try {
    await mongoose.disconnect();
  } catch (disconnectError) {
    console.error(`MongoDB cleanup failed; error type: ${disconnectError.name || 'Error'}.`);
  }
  process.exitCode = 1;
});

export default app;
