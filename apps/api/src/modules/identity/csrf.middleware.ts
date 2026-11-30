import type { NextFunction, Request, Response } from 'express';
import { sendError } from '../../common/envelope.js';
import {
  CSRF_COOKIE_NAME,
  hashSessionToken,
  SESSION_COOKIE_NAME,
  timingSafeMatch,
  verifySignedCsrfToken,
} from './session-token.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function extractOriginFromReferer(referer: string | undefined): string | null {
  if (!referer) {
    return null;
  }
  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

export function createCsrfProtection(allowedOrigins: string[], csrfSecret: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (SAFE_METHODS.has(req.method)) {
      next();
      return;
    }

    const requestOrigin = req.header('origin') ?? extractOriginFromReferer(req.header('referer'));
    if (requestOrigin && !allowedOrigins.includes(requestOrigin)) {
      sendError(req, res, 403, 'CSRF_ORIGIN_MISMATCH', 'Origin not permitted');
      return;
    }

    const cookies = req.cookies as Record<string, unknown> | undefined;
    const cookieToken = typeof cookies?.[CSRF_COOKIE_NAME] === 'string'
      ? cookies[CSRF_COOKIE_NAME]
      : '';
    const headerToken = req.header('x-csrf-token') ?? '';

    if (!timingSafeMatch(cookieToken, headerToken)) {
      sendError(req, res, 403, 'CSRF_INVALID', 'Invalid or missing CSRF token');
      return;
    }

    const rawSessionCookie = typeof cookies?.[SESSION_COOKIE_NAME] === 'string'
      ? cookies[SESSION_COOKIE_NAME]
      : null;
    const sessionTokenHash = rawSessionCookie ? hashSessionToken(rawSessionCookie) : null;

    if (!verifySignedCsrfToken(headerToken, sessionTokenHash, csrfSecret)) {
      sendError(req, res, 403, 'CSRF_INVALID', 'Invalid or missing CSRF token');
      return;
    }

    next();
  };
}
