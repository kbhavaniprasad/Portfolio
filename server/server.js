import 'dotenv/config';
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

// Establish Database Connection
connectDB();

// Security HTTP Headers with Helmet
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

// CORS Configuration
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, or Postman)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin) || (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) {
        return callback(null, true);
      }
      return callback(new Error('Blocked by CORS policy'));
    },
    methods: ['GET', 'POST', 'OPTIONS']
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
  res.status(200).json({
    status: isDBConnected() ? 'online' : 'degraded',
    database: {
      connected: isDBConnected(),
      name: isDBConnected() ? mongoose.connection.name : null
    },
    timestamp: new Date().toISOString(),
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
if (!Number.isInteger(PORT) || PORT < 0 || PORT > 65535) {
  throw new Error('PORT must be a valid TCP port number.');
}

const server = app.listen(PORT, () => {
  console.log(`Portfolio API listening on port ${PORT} [mode: ${process.env.NODE_ENV || 'development'}].`);
});
server.on('error', (error) => {
  const code = typeof error.code === 'string' && /^[A-Z0-9_-]{1,40}$/i.test(error.code) ? error.code : 'unavailable';
  console.error(`Portfolio API failed to listen on port ${PORT}; error code: ${code}.`);
  process.exitCode = 1;
});

export default app;
