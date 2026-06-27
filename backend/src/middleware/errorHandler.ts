import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { logger } from '../utils/logger';

// ─────────────────────────────────────────────
// AppError – custom operational error class
// ─────────────────────────────────────────────

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly code?: string;

  constructor(message: string, statusCode = 500, code?: string) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.isOperational = true;
    this.code = code;
    Error.captureStackTrace(this, this.constructor);
  }
}

// ─────────────────────────────────────────────
// Error response shape
// ─────────────────────────────────────────────

interface ErrorResponse {
  success: false;
  message: string;
  code?: string;
  errors?: unknown;
  stack?: string;
}

// ─────────────────────────────────────────────
// Global error handler middleware
// ─────────────────────────────────────────────

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const isDev = process.env.NODE_ENV === 'development';

  // ── Zod validation errors ──
  if (err instanceof ZodError) {
    const errors = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    res.status(422).json({
      success: false,
      message: 'Validation failed',
      errors,
    } satisfies ErrorResponse & { errors: unknown });
    return;
  }

  // ── Multer errors ──
  if (
    err instanceof Error &&
    err.constructor.name === 'MulterError'
  ) {
    const multerErr = err as Error & { code?: string; field?: string };
    let message = 'File upload error';
    if (multerErr.code === 'LIMIT_FILE_SIZE') {
      message = 'File size exceeds the allowed limit';
    } else if (multerErr.code === 'LIMIT_FILE_COUNT') {
      message = 'Too many files uploaded';
    } else if (multerErr.code === 'LIMIT_UNEXPECTED_FILE') {
      message = `Unexpected field: ${multerErr.field}`;
    }
    res.status(400).json({ success: false, message } satisfies ErrorResponse);
    return;
  }

  // ── Prisma errors ──
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const field = Array.isArray(err.meta?.target)
        ? (err.meta!.target as string[]).join(', ')
        : 'field';
      res.status(409).json({
        success: false,
        message: `A record with this ${field} already exists`,
        code: 'DUPLICATE_ENTRY',
      } satisfies ErrorResponse);
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        success: false,
        message: 'Record not found',
        code: 'NOT_FOUND',
      } satisfies ErrorResponse);
      return;
    }
    logger.error('Prisma known error:', { code: err.code, message: err.message });
    res.status(500).json({
      success: false,
      message: 'Database error occurred',
    } satisfies ErrorResponse);
    return;
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(400).json({
      success: false,
      message: 'Invalid data provided to database',
    } satisfies ErrorResponse);
    return;
  }

  // ── Operational AppError ──
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
      ...(isDev && { stack: err.stack }),
    } satisfies ErrorResponse);
    return;
  }

  // ── JWT errors ──
  if (err instanceof Error && err.name === 'JsonWebTokenError') {
    res.status(401).json({
      success: false,
      message: 'Invalid token',
      code: 'INVALID_TOKEN',
    } satisfies ErrorResponse);
    return;
  }

  if (err instanceof Error && err.name === 'TokenExpiredError') {
    res.status(401).json({
      success: false,
      message: 'Token has expired',
      code: 'TOKEN_EXPIRED',
    } satisfies ErrorResponse);
    return;
  }

  // ── Unknown / programming errors ──
  const error = err instanceof Error ? err : new Error(String(err));
  logger.error('Unhandled error', {
    message: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
  });

  res.status(500).json({
    success: false,
    message: isDev ? error.message : 'An unexpected server error occurred',
    ...(isDev && { stack: error.stack }),
  } satisfies ErrorResponse);
}
