import type { PublicUser } from '@bzybees/contracts/auth';
import type { Role } from '@bzybees/contracts/roles';
import type { NextFunction, Request, Response } from 'express';
import { sendError } from '../../common/envelope.js';
import { type IdentityRepository, toPublicUser } from './identity.repository.js';
import { hashSessionToken, SESSION_COOKIE_NAME } from './session-token.js';

export interface AuthContext {
  userId: string;
  sessionId: string;
  user: PublicUser;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export function createRequireAuth(repo: IdentityRepository) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void (async () => {
      const cookies = req.cookies as Record<string, unknown> | undefined;
      const rawToken = typeof cookies?.[SESSION_COOKIE_NAME] === 'string'
        ? cookies[SESSION_COOKIE_NAME]
        : null;

      if (!rawToken) {
        sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
        return;
      }

      const tokenHash = hashSessionToken(rawToken);
      const session = await repo.findSessionByTokenHash(tokenHash);
      if (session?.revokedAt !== null || session.expiresAt.getTime() <= Date.now()) {
        sendError(req, res, 401, 'UNAUTHENTICATED', 'Session is invalid or expired');
        return;
      }

      const user = await repo.findUserById(session.userId);
      if (!user?.isActive) {
        sendError(req, res, 401, 'UNAUTHENTICATED', 'Account is inactive');
        return;
      }

      req.auth = {
        userId: user.id,
        sessionId: session.id,
        user: toPublicUser(user),
      };
      next();
    })().catch(next);
  };
}

export function requireRoles(...allowedRoles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
      return;
    }

    if (allowedRoles.length === 0) {
      sendError(req, res, 403, 'FORBIDDEN', 'Access denied');
      return;
    }

    const hasRole = req.auth.user.roles.some((role) => allowedRoles.includes(role));
    if (!hasRole) {
      sendError(req, res, 403, 'FORBIDDEN', 'Insufficient permissions');
      return;
    }

    next();
  };
}
