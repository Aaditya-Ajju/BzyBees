import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { sendError } from './envelope.js';

function formatZodIssues(issues: { path: (string | number)[]; message: string; code: string }[]) {
  return issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
    code: issue.code,
  }));
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      sendError(req, res, 400, 'VALIDATION_ERROR', 'Request body validation failed', formatZodIssues(result.error.issues));
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      sendError(req, res, 400, 'VALIDATION_ERROR', 'Query parameter validation failed', formatZodIssues(result.error.issues));
      return;
    }
    req.query = result.data as Request['query'];
    next();
  };
}

export function validateParams<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      sendError(req, res, 400, 'VALIDATION_ERROR', 'Route parameter validation failed', formatZodIssues(result.error.issues));
      return;
    }
    req.params = result.data as Request['params'];
    next();
  };
}
