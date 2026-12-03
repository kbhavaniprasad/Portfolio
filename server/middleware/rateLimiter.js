import rateLimit from 'express-rate-limit';

/**
 * Contact form rate limiter
 * Limits submissions per IP; development allows rapid local verification.
 */
export const contactLimiter = rateLimit({
  windowMs: process.env.NODE_ENV === 'production' ? 15 * 60 * 1000 : 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 5 : 30,
  standardHeaders: true, // Return standard RateLimit-* headers
  legacyHeaders: false, // Disable X-RateLimit-* headers
  // Count failed requests toward abuse protection, but allow routine local testing.
  skipSuccessfulRequests: process.env.NODE_ENV !== 'production',
  handler: (req, res, next, options) => {
    const retryAfterSeconds = Math.ceil(options.windowMs / 1000);
    res.set('Retry-After', String(retryAfterSeconds));
    res.status(429).json({
      success: false,
      error: `Too many contact attempts. Please try again in ${Math.ceil(retryAfterSeconds / 60)} minutes.`,
      retryAfter: retryAfterSeconds
    });
  },
  message: {
    success: false,
    error: 'Too many contact attempts. Please try again later.'
  }
});
