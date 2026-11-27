const { Prisma } = require('@prisma/client');
const { sendError } = require('../utils/response');
const env = require('../config/env');

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  // Handle known operational errors
  if (err.isOperational) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      code: err.code,
      details: err.details,
    });
  }

  // Handle Prisma known errors safely
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = err.meta?.target ? err.meta.target.join(', ') : 'field';
      return sendError(res, {
        statusCode: 409,
        message: `A record with this ${target} already exists`,
        code: 'DUPLICATE_ENTRY',
      });
    }
    if (err.code === 'P2025') {
      return sendError(res, {
        statusCode: 404,
        message: 'Requested record was not found',
        code: 'NOT_FOUND',
      });
    }
    if (err.code === 'P2003') {
      return sendError(res, {
        statusCode: 400,
        message: 'Invalid reference to a related resource',
        code: 'FOREIGN_KEY_ERROR',
      });
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return sendError(res, {
      statusCode: 400,
      message: 'Invalid request parameters',
      code: 'VALIDATION_ERROR',
    });
  }

  // Handle malformed JSON payloads
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      statusCode: 400,
      message: 'Malformed JSON request body',
      code: 'INVALID_JSON',
    });
  }

  if (env.nodeEnv !== 'test') {
    console.error('[Unhandled Error]', err);
  }

  return sendError(res, {
    statusCode: 500,
    message: 'An unexpected internal error occurred',
    code: 'INTERNAL_ERROR',
  });
};

module.exports = errorHandler;
