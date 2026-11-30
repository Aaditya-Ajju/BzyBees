import type { NextFunction, Request, Response } from 'express';
import { sendError } from './envelope.js';
import { logger } from './logger.js';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function notFoundHandler(req: Request, res: Response): void {
  sendError(req, res, 404, 'NOT_FOUND', 'The requested resource was not found');
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    sendError(req, res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  logger.error({ requestId: req.requestId, err }, 'Unhandled application error');
  sendError(req, res, 500, 'INTERNAL_ERROR', 'An unexpected error occurred');
}
