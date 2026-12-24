const { Prisma } = require('@prisma/client');
const { AppError } = require('../utils/errors');
const { sendError } = require('../utils/response');
const env = require('../config/env');

const notFoundHandler = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
};

const errorHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    return sendError(res, err);
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return sendError(
        res,
        new AppError('A record with that unique value already exists.', 409, 'UNIQUE_CONSTRAINT')
      );
    }
    if (err.code === 'P2025') {
      return sendError(res, new AppError('Requested record was not found.', 404, 'NOT_FOUND'));
    }
  }

  if (err.name === 'SyntaxError' && err.status === 400) {
    return sendError(res, new AppError('Malformed JSON payload.', 400, 'INVALID_JSON'));
  }

  if (!env.isTest) {
    console.error('[DEEPER Error]', err);
  }

  return sendError(
    res,
    new AppError(
      env.isProd ? 'Internal server error' : err.message || 'Internal server error',
      500,
      'INTERNAL_ERROR'
    )
  );
};

module.exports = { notFoundHandler, errorHandler };

