import { errorEnvelope, type Meta, successEnvelope } from '@bzybees/contracts/envelopes';
import type { Request, Response } from 'express';

export function buildMeta(req: Request): Meta {
  return {
    requestId: req.requestId,
    timestamp: new Date().toISOString(),
  };
}

export function sendSuccess(req: Request, res: Response, statusCode: number, data: unknown): void {
  res.status(statusCode).json(successEnvelope(data, buildMeta(req)));
}

export function sendError(
  req: Request,
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: unknown,
): void {
  res.status(statusCode).json(errorEnvelope(code, message, buildMeta(req), details));
}
