import mongoose from 'mongoose';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/appError';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details ?? null,
      },
    });
  }

  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    const field = firstIssue?.path?.length ? `${firstIssue.path.join('.')}: ` : '';
    const detailMsg = firstIssue ? `${field}${firstIssue.message}` : 'Request validation failed';
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: detailMsg,
        details: error.issues,
      },
    });
  }

  if (error instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: `Invalid identifier: ${error.path}`,
      },
    });
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      error: {
        code: 'MODEL_VALIDATION_ERROR',
        message: 'Data validation failed',
        details: error.errors,
      },
    });
  }

  const potentialMongoError = error as {
    code?: number;
    message?: string;
    keyPattern?: Record<string, unknown>;
  };
  if (potentialMongoError.code === 11000) {
    const keys = potentialMongoError.keyPattern ? Object.keys(potentialMongoError.keyPattern).join(', ') : '';
    return res.status(409).json({
      error: {
        code: 'DUPLICATE_RESOURCE',
        message: keys ? `Duplicate value for: ${keys}` : 'Resource already exists',
      },
    });
  }

  const potentialBodyError = error as { type?: string; status?: number; name?: string };
  if (potentialBodyError.type === 'entity.parse.failed' || (error instanceof SyntaxError && potentialBodyError.status === 400)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
      },
    });
  }

  if (potentialBodyError.type === 'entity.too.large' || potentialBodyError.status === 413) {
    return res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload exceeds allowed size limit',
      },
    });
  }

  if (potentialBodyError.name === 'TokenExpiredError' || potentialBodyError.name === 'JsonWebTokenError') {
    return res.status(401).json({
      error: {
        code: 'AUTH_INVALID_TOKEN',
        message: 'Authentication token is invalid or expired',
      },
    });
  }

  console.error('Unhandled error', error);
  return res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  });
};
