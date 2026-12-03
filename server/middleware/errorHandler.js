/**
 * Centralized Express Error Handling Middleware
 */
export const notFoundHandler = (req, res, next) => {
  const error = new Error('Resource not found.');
  error.statusCode = 404;
  res.status(404);
  next(error);
};

export const errorHandler = (err, req, res, next) => {
  // Rate limit errors from express-rate-limit carry a statusCode of 429
  const statusCode = err.statusCode || err.status || (res.statusCode === 200 ? 500 : res.statusCode);
  const clientError = statusCode < 500;
  const errorCode = typeof err.code === 'number'
    ? err.code
    : (typeof err.code === 'string' && /^[A-Z0-9_-]{1,40}$/i.test(err.code) ? err.code : 'unavailable');
  console.error('[API Error]', {
    method: req.method,
    path: req.path,
    statusCode,
    type: err.name || 'Error',
    code: errorCode
  });
  res.status(statusCode).json({
    success: false,
    error: clientError ? err.message : 'An unexpected server error occurred. Please try again later.'
  });
};
