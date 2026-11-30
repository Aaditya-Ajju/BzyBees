import {
  type AuthUserResponse,
  type CsrfTokenResponse,
  type LoginRequest,
  LoginRequestSchema,
  type LogoutResponse,
  type RegisterRequest,
  RegisterRequestSchema,
} from '@bzybees/contracts/auth';
import { type Request, Router } from 'express';
import type { ApiConfig } from '../../common/env.js';
import { sendError, sendSuccess } from '../../common/envelope.js';
import { validateBody } from '../../common/validate.js';
import { createRequireAuth } from './auth.middleware.js';
import {
  ConflictError,
  type IdentityRepository,
  toPublicUser,
} from './identity.repository.js';
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from './password.js';
import { createRateLimiter } from './rate-limit.middleware.js';
import {
  clearCsrfCookie,
  clearSessionCookie,
  createSignedCsrfToken,
  generateOpaqueToken,
  hashSessionToken,
  SESSION_COOKIE_NAME,
  setCsrfCookie,
  setSessionCookie,
} from './session-token.js';

export interface AuthRouterDeps {
  repo: IdentityRepository;
  config: ApiConfig;
  authRateLimitMax?: number;
  authRateLimitWindowMs?: number;
}

function getRawSessionCookie(req: Request): string | null {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  return typeof cookies?.[SESSION_COOKIE_NAME] === 'string'
    ? cookies[SESSION_COOKIE_NAME]
    : null;
}

async function revokeExistingSessionIfPresent(
  req: Request,
  repo: IdentityRepository,
): Promise<void> {
  const rawToken = getRawSessionCookie(req);
  if (!rawToken) {
    return;
  }
  const existing = await repo.findSessionByTokenHash(hashSessionToken(rawToken));
  if (existing?.revokedAt === null) {
    await repo.revokeSessionById(existing.id);
  }
}

export function createAuthRouter({
  repo,
  config,
  authRateLimitMax = 10,
  authRateLimitWindowMs = 15 * 60 * 1000,
}: AuthRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(repo);
  const authRateLimiter = createRateLimiter({
    windowMs: authRateLimitWindowMs,
    maxRequests: authRateLimitMax,
  });

  router.get('/csrf', (req, res) => {
    const rawSession = getRawSessionCookie(req);
    const sessionTokenHash = rawSession ? hashSessionToken(rawSession) : null;
    const csrfToken = createSignedCsrfToken(sessionTokenHash, config.csrfSecret);
    setCsrfCookie(res, csrfToken, config);
    const payload: CsrfTokenResponse = { csrfToken };
    sendSuccess(req, res, 200, payload);
  });

  router.post(
    '/register',
    authRateLimiter,
    validateBody(RegisterRequestSchema),
    (req, res, next) => {
      void (async () => {
        const body = req.body as RegisterRequest;
        const passwordHash = await hashPassword(body.password);
        const rawSessionToken = generateOpaqueToken();
        const tokenHash = hashSessionToken(rawSessionToken);
        const expiresAt = new Date(Date.now() + config.sessionTtlMs);

        try {
          const user = await repo.createCustomerWithSession({
            email: body.email,
            passwordHash,
            displayName: body.displayName,
            tokenHash,
            expiresAt,
            userAgent: req.header('user-agent') ?? '',
            ipAddress: req.ip ?? '',
            requestId: req.requestId,
          });

          await revokeExistingSessionIfPresent(req, repo);

          const csrfToken = createSignedCsrfToken(tokenHash, config.csrfSecret);
          setSessionCookie(res, rawSessionToken, config);
          setCsrfCookie(res, csrfToken, config);
          const payload: AuthUserResponse = { user };
          sendSuccess(req, res, 201, payload);
        } catch (err) {
          if (err instanceof ConflictError) {
            sendError(
              req,
              res,
              409,
              'REGISTRATION_FAILED',
              'Unable to register with the provided details',
            );
            return;
          }
          throw err;
        }
      })().catch(next);
    },
  );

  router.post(
    '/login',
    authRateLimiter,
    validateBody(LoginRequestSchema),
    (req, res, next) => {
      void (async () => {
        const body = req.body as LoginRequest;
        const user = await repo.findUserByEmail(body.email);

        if (!user?.isActive || !user.passwordHash) {
          await verifyPassword(DUMMY_PASSWORD_HASH, body.password);
          await repo.recordAudit({
            actorId: user ? user.id : null,
            actorRole: user ? (user.roles[0] ?? 'customer') : 'anonymous',
            action: 'auth.login_failed',
            resourceType: 'session',
            resourceId: user ? user.id : 'unknown',
            metadata: { reason: 'invalid_credentials' },
            ipAddress: req.ip ?? '',
            requestId: req.requestId,
          });
          sendError(req, res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
          return;
        }

        const isValid = await verifyPassword(user.passwordHash, body.password);
        if (!isValid) {
          await repo.recordAudit({
            actorId: user.id,
            actorRole: user.roles[0] ?? 'customer',
            action: 'auth.login_failed',
            resourceType: 'session',
            resourceId: user.id,
            metadata: { reason: 'invalid_credentials' },
            ipAddress: req.ip ?? '',
            requestId: req.requestId,
          });
          sendError(req, res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
          return;
        }

        await revokeExistingSessionIfPresent(req, repo);

        const rawSessionToken = generateOpaqueToken();
        const tokenHash = hashSessionToken(rawSessionToken);
        const expiresAt = new Date(Date.now() + config.sessionTtlMs);

        const session = await repo.createSession({
          userId: user.id,
          tokenHash,
          expiresAt,
          userAgent: req.header('user-agent') ?? '',
          ipAddress: req.ip ?? '',
        });

        await repo.recordAudit({
          actorId: user.id,
          actorRole: user.roles[0] ?? 'customer',
          action: 'auth.login',
          resourceType: 'session',
          resourceId: session.id,
          metadata: { method: 'email_password' },
          ipAddress: req.ip ?? '',
          requestId: req.requestId,
        });

        const csrfToken = createSignedCsrfToken(tokenHash, config.csrfSecret);
        setSessionCookie(res, rawSessionToken, config);
        setCsrfCookie(res, csrfToken, config);
        const payload: AuthUserResponse = { user: toPublicUser(user) };
        sendSuccess(req, res, 200, payload);
      })().catch(next);
    },
  );

  router.post('/logout', requireAuth, (req, res, next) => {
    void (async () => {
      if (!req.auth) {
        sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
        return;
      }

      await repo.revokeSessionById(req.auth.sessionId);
      await repo.recordAudit({
        actorId: req.auth.userId,
        actorRole: req.auth.user.roles[0] ?? 'customer',
        action: 'auth.logout',
        resourceType: 'session',
        resourceId: req.auth.sessionId,
        metadata: {},
        ipAddress: req.ip ?? '',
        requestId: req.requestId,
      });

      clearSessionCookie(res, config);
      clearCsrfCookie(res, config);
      const payload: LogoutResponse = { loggedOut: true };
      sendSuccess(req, res, 200, payload);
    })().catch(next);
  });

  router.get('/me', requireAuth, (req, res) => {
    if (!req.auth) {
      sendError(req, res, 401, 'UNAUTHENTICATED', 'Authentication required');
      return;
    }
    const payload: AuthUserResponse = { user: req.auth.user };
    sendSuccess(req, res, 200, payload);
  });

  return router;
}
