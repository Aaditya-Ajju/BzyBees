import { ROLES, type Role } from '@bzybees/contracts';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { type ApiConfig, loadApiConfig } from '../common/env.js';
import { requestIdMiddleware } from '../common/request-id.js';
import { createRequireAuth, requireRoles } from '../modules/identity/auth.middleware.js';
import {
  type AuditEventInput,
  ConflictError,
  type CreateSessionInput,
  type CreateUserWithSessionInput,
  type IdentityRepository,
  type StoredSessionRecord,
  type StoredUserRecord,
} from '../modules/identity/identity.repository.js';
import { hashPassword, verifyPassword } from '../modules/identity/password.js';

class InMemoryIdentityRepository implements IdentityRepository {
  users = new Map<string, StoredUserRecord>();
  sessions = new Map<string, StoredSessionRecord>();
  audits: AuditEventInput[] = [];
  private seq = 1;

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const normalized = email.toLowerCase();
    for (const user of this.users.values()) {
      if (user.email === normalized) {
        return Promise.resolve(user);
      }
    }
    return Promise.resolve(null);
  }

  async findUserById(userId: string): Promise<StoredUserRecord | null> {
    return Promise.resolve(this.users.get(userId) ?? null);
  }

  async createCustomerWithSession(input: CreateUserWithSessionInput) {
    if (await this.findUserByEmail(input.email)) {
      throw new ConflictError('Duplicate email');
    }
    const userId = `user-${String(this.seq++)}`;
    const user: StoredUserRecord = {
      id: userId,
      email: input.email.toLowerCase(),
      displayName: input.displayName,
      passwordHash: input.passwordHash,
      isActive: true,
      roles: [ROLES.CUSTOMER],
    };
    this.users.set(userId, user);

    await this.createSession({
      userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
    });

    await this.recordAudit({
      actorId: userId,
      actorRole: ROLES.CUSTOMER,
      action: 'auth.register',
      resourceType: 'user',
      resourceId: userId,
      ipAddress: input.ipAddress,
      requestId: input.requestId,
    });

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: user.roles,
    };
  }

  async createSession(input: CreateSessionInput): Promise<StoredSessionRecord> {
    const sessionId = `sess-${String(this.seq++)}`;
    const record: StoredSessionRecord = {
      id: sessionId,
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      revokedAt: null,
    };
    this.sessions.set(sessionId, record);
    return Promise.resolve(record);
  }

  async findSessionByTokenHash(tokenHash: string): Promise<StoredSessionRecord | null> {
    for (const session of this.sessions.values()) {
      if (session.tokenHash === tokenHash) {
        return Promise.resolve(session);
      }
    }
    return Promise.resolve(null);
  }

  async revokeSessionById(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session?.revokedAt === null) {
      session.revokedAt = new Date();
    }
    return Promise.resolve();
  }

  async recordAudit(event: AuditEventInput): Promise<void> {
    this.audits.push(event);
    return Promise.resolve();
  }
}

const TEST_CONFIG: ApiConfig = {
  nodeEnv: 'test',
  port: 4000,
  mongodbUri: 'mongodb://localhost:27017/bzybees_test?replicaSet=rs0',
  corsOrigins: ['http://localhost:5173'],
  csrfSecret: 'test-only-csrf-secret-at-least-32-chars-long',
  trustProxy: 0,
  sessionTtlMs: 24 * 60 * 60 * 1000,
  cookieSameSite: 'lax',
  cookieSecure: false,
  logLevel: 'silent',
};

function getCsrfTokenFromRes(res: request.Response): string {
  const body = res.body as { data: { csrfToken: string } };
  return body.data.csrfToken;
}

describe('Auth, Sessions, CSRF, RBAC, Rate Limit & CORS', () => {
  it('hashes and verifies passwords using Argon2id', async () => {
    const hash = await hashPassword('StrongPass#2026');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(hash, 'StrongPass#2026')).toBe(true);
    expect(await verifyPassword(hash, 'WrongPassword')).toBe(false);
  });

  it('validates environment, production requirements, trustProxy, and cookie configuration', () => {
    expect(() => loadApiConfig({ CORS_ORIGIN: '*' })).toThrow();
    expect(() =>
      loadApiConfig({ COOKIE_SAME_SITE: 'none', COOKIE_SECURE: 'false' }),
    ).toThrow();
    expect(() => loadApiConfig({ TRUST_PROXY: 'true' })).toThrow();
    expect(() => loadApiConfig({ TRUST_PROXY: '-1' })).toThrow();
    expect(() => loadApiConfig({ NODE_ENV: 'production' })).toThrow();
    expect(() =>
      loadApiConfig({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb://db.internal:27017/bzybees?replicaSet=rs0',
        CORS_ORIGIN: 'https://app.bzybees.in',
        CSRF_SECRET: 'too-short',
      }),
    ).toThrow();

    const prod = loadApiConfig({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb://db.internal:27017/bzybees?replicaSet=rs0',
      CORS_ORIGIN: 'https://app.bzybees.in',
      CSRF_SECRET: 'prod-csrf-secret-with-at-least-32-characters',
      TRUST_PROXY: '1',
    });
    expect(prod.cookieSecure).toBe(true);
    expect(prod.trustProxy).toBe(1);
    expect(prod.corsOrigins).toEqual(['https://app.bzybees.in']);
  });

  it('enforces registration validation, sets HTTP-only session cookie, and rejects invalid CSRF', async () => {
    const repo = new InMemoryIdentityRepository();
    const app = createApp({ config: TEST_CONFIG, identityRepo: repo, enableHttpLogging: false });
    const agent = request.agent(app);

    // Missing CSRF token is rejected with 403
    const noCsrf = await agent
      .post('/api/v1/auth/register')
      .send({ email: 'alice@example.com', password: 'Password123!', displayName: 'Alice' });
    expect(noCsrf.status).toBe(403);
    expect((noCsrf.body as { error: { code: string } }).error.code).toBe('CSRF_INVALID');

    // Attacker-planted cookie + header with invalid HMAC is rejected with 403
    const planted = await request(app)
      .post('/api/v1/auth/register')
      .set('Cookie', 'bzybees_csrf=anon.attackernonce.forgedsig')
      .set('X-CSRF-Token', 'anon.attackernonce.forgedsig')
      .send({ email: 'alice@example.com', password: 'Password123!', displayName: 'Alice' });
    expect(planted.status).toBe(403);
    expect((planted.body as { error: { code: string } }).error.code).toBe('CSRF_INVALID');

    // Malformed CSRF token is rejected with 403
    const malformed = await request(app)
      .post('/api/v1/auth/register')
      .set('Cookie', 'bzybees_csrf=malformed')
      .set('X-CSRF-Token', 'malformed')
      .send({ email: 'alice@example.com', password: 'Password123!', displayName: 'Alice' });
    expect(malformed.status).toBe(403);

    // Mismatched same-length CSRF token is rejected with 403
    const csrfRes = await agent.get('/api/v1/auth/csrf');
    const csrfToken = getCsrfTokenFromRes(csrfRes);
    const tampered = `${csrfToken.slice(0, -1)}${csrfToken.endsWith('A') ? 'B' : 'A'}`;
    const mismatched = await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', tampered)
      .send({ email: 'alice@example.com', password: 'Password123!', displayName: 'Alice' });
    expect(mismatched.status).toBe(403);

    const badOrigin = await agent
      .post('/api/v1/auth/register')
      .set('Origin', 'https://evil.example.com')
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'alice@example.com', password: 'Password123!', displayName: 'Alice' });
    expect(badOrigin.status).toBe(403);
    expect((badOrigin.body as { error: { code: string } }).error.code).toBe(
      'CSRF_ORIGIN_MISMATCH',
    );

    // Invalid body returns 400 VALIDATION_ERROR
    const invalidReg = await agent
      .post('/api/v1/auth/register')
      .set('Origin', 'http://localhost:5173')
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'not-an-email', password: '123', displayName: 'A' });
    expect(invalidReg.status).toBe(400);
    expect((invalidReg.body as { error: { code: string } }).error.code).toBe('VALIDATION_ERROR');

    // Valid registration succeeds
    const validReg = await agent
      .post('/api/v1/auth/register')
      .set('Origin', 'http://localhost:5173')
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'alice@example.com', password: 'Password123!', displayName: 'Alice' });

    expect(validReg.status).toBe(201);
    const setCookies = validReg.headers['set-cookie'] as unknown as string[];
    const sessionCookie = setCookies.find((c) => c.startsWith('bzybees_session='));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain('HttpOnly');
    expect(sessionCookie).toContain('SameSite=Lax');

    const regBody = validReg.body as { data: { user: Record<string, unknown> } };
    expect(regBody.data.user['email']).toBe('alice@example.com');
    expect(regBody.data.user['passwordHash']).toBeUndefined();

    // /auth/me succeeds when authenticated
    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect((meRes.body as { data: { user: { email: string } } }).data.user.email).toBe(
      'alice@example.com',
    );

    const setCookiesList = validReg.headers['set-cookie'] as unknown as string[];
    const rawSessionPair =
      setCookiesList.find((c) => c.startsWith('bzybees_session='))?.split(';')[0] ?? '';

    // Anonymous CSRF token cannot be used once a session cookie is present
    const anonCsrfRes = await request(app).get('/api/v1/auth/csrf');
    const anonToken = getCsrfTokenFromRes(anonCsrfRes);
    const anonOnAuth = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', `${rawSessionPair}; bzybees_csrf=${anonToken}`)
      .set('X-CSRF-Token', anonToken);
    expect(anonOnAuth.status).toBe(403);
  });

  it('supports login, generic login failures, logout revocation, and expired session rejection', async () => {
    const repo = new InMemoryIdentityRepository();
    const app = createApp({ config: TEST_CONFIG, identityRepo: repo, enableHttpLogging: false });
    const agent = request.agent(app);

    // Unauthenticated /auth/me returns 401
    const unauthMe = await request(app).get('/api/v1/auth/me');
    expect(unauthMe.status).toBe(401);

    // Seed user via register
    const csrf1 = getCsrfTokenFromRes(await agent.get('/api/v1/auth/csrf'));
    const reg = await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', csrf1)
      .send({ email: 'bob@example.com', password: 'Password123!', displayName: 'Bob' });
    expect(reg.status).toBe(201);

    // Logout requires CSRF, revokes session, and clears both session & CSRF cookies
    const csrf2 = getCsrfTokenFromRes(await agent.get('/api/v1/auth/csrf'));
    const logoutRes = await agent.post('/api/v1/auth/logout').set('X-CSRF-Token', csrf2);
    expect(logoutRes.status).toBe(200);
    const logoutCookies = logoutRes.headers['set-cookie'] as unknown as string[];
    expect(logoutCookies.some((c) => c.startsWith('bzybees_session=;'))).toBe(true);
    expect(logoutCookies.some((c) => c.startsWith('bzybees_csrf=;'))).toBe(true);

    // /auth/me after logout returns 401
    const meAfterLogout = await agent.get('/api/v1/auth/me');
    expect(meAfterLogout.status).toBe(401);

    // Generic error for non-existent user and wrong password
    const csrf3 = getCsrfTokenFromRes(await agent.get('/api/v1/auth/csrf'));
    const unknownLogin = await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf3)
      .send({ email: 'nobody@example.com', password: 'Password123!' });
    const wrongPassLogin = await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf3)
      .send({ email: 'bob@example.com', password: 'WrongPassword!' });

    expect(unknownLogin.status).toBe(401);
    expect(wrongPassLogin.status).toBe(401);
    expect(unknownLogin.body).toMatchObject({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });
    expect(wrongPassLogin.body).toMatchObject({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });

    // Successful login creates a new session
    const okLogin = await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf3)
      .send({ email: 'bob@example.com', password: 'Password123!' });
    expect(okLogin.status).toBe(200);
    const firstSessionCookies = okLogin.headers['set-cookie'] as unknown as string[];
    const firstSessionCookie = firstSessionCookies.find((c) => c.startsWith('bzybees_session='));
    expect(firstSessionCookie).toBeDefined();

    // Logging in again rotates session and revokes the previous session cookie
    const csrf4 = getCsrfTokenFromRes(await agent.get('/api/v1/auth/csrf'));
    const secondLogin = await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf4)
      .send({ email: 'bob@example.com', password: 'Password123!' });
    expect(secondLogin.status).toBe(200);

    const replayOld = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', firstSessionCookie ?? '');
    expect(replayOld.status).toBe(401);

    // Force-expire all sessions and verify 401
    for (const s of repo.sessions.values()) {
      s.expiresAt = new Date(Date.now() - 1000);
    }
    const expiredMe = await agent.get('/api/v1/auth/me');
    expect(expiredMe.status).toBe(401);
  });

  it('rejects inactive accounts on login and /auth/me, and handles concurrent duplicate registration', async () => {
    const repo = new InMemoryIdentityRepository();
    const hash = await hashPassword('Password123!');
    repo.users.set('inactive-1', {
      id: 'inactive-1',
      email: 'inactive@example.com',
      displayName: 'Inactive User',
      passwordHash: hash,
      isActive: false,
      roles: [ROLES.CUSTOMER],
    });
    await repo.createSession({
      userId: 'inactive-1',
      tokenHash: (await import('../modules/identity/session-token.js')).hashSessionToken(
        'inactive-raw-token',
      ),
      expiresAt: new Date(Date.now() + 60_000),
      userAgent: '',
      ipAddress: '',
    });

    const app = createApp({ config: TEST_CONFIG, identityRepo: repo, enableHttpLogging: false });
    const csrf = getCsrfTokenFromRes(await request(app).get('/api/v1/auth/csrf'));
    const csrfCookie = `bzybees_csrf=${csrf}`;

    // Inactive user cannot log in (generic error)
    const inactiveLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', csrfCookie)
      .set('X-CSRF-Token', csrf)
      .send({ email: 'inactive@example.com', password: 'Password123!' });
    expect(inactiveLogin.status).toBe(401);
    expect(inactiveLogin.body).toMatchObject({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });

    // Inactive user session is rejected on /auth/me
    const inactiveMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', 'bzybees_session=inactive-raw-token');
    expect(inactiveMe.status).toBe(401);

    // Concurrent duplicate registration yields one 201 and one 409
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/auth/register')
        .set('Cookie', csrfCookie)
        .set('X-CSRF-Token', csrf)
        .send({ email: 'race@example.com', password: 'Password123!', displayName: 'Race One' }),
      request(app)
        .post('/api/v1/auth/register')
        .set('Cookie', csrfCookie)
        .set('X-CSRF-Token', csrf)
        .send({ email: 'race@example.com', password: 'Password123!', displayName: 'Race Two' }),
    ]);

    expect([r1.status, r2.status].sort()).toEqual([201, 409]);
  });

  it('enforces RBAC permissions server-side', async () => {
    const repo = new InMemoryIdentityRepository();
    const customerId = 'user-cust';
    const opsId = 'user-ops';
    const hash = await hashPassword('Password123!');

    repo.users.set(customerId, {
      id: customerId,
      email: 'cust@example.com',
      displayName: 'Cust',
      passwordHash: hash,
      isActive: true,
      roles: [ROLES.CUSTOMER],
    });
    repo.users.set(opsId, {
      id: opsId,
      email: 'ops@example.com',
      displayName: 'Ops',
      passwordHash: hash,
      isActive: true,
      roles: [ROLES.OPS],
    });

    const app = createApp({ config: TEST_CONFIG, identityRepo: repo, enableHttpLogging: false });
    const rbacRouter = express.Router();
    const requireAuth = createRequireAuth(repo);
    rbacRouter.get('/ops-only', requireAuth, requireRoles(ROLES.OPS, ROLES.ADMIN), (_req, res) => {
      res.status(200).json({ ok: true });
    });
    rbacRouter.get('/default-deny', requireAuth, requireRoles(...([] as Role[])), (_req, res) => {
      res.status(200).json({ ok: true });
    });

    // Mount RBAC test router on a minimal Express app sharing cookieParser + repo
    const testApp = express();
    testApp.use(requestIdMiddleware);
    testApp.use(app);
    // Test directly using cookie from login against a dedicated test route
    const custAgent = request.agent(app);
    const csrf1 = getCsrfTokenFromRes(await custAgent.get('/api/v1/auth/csrf'));
    await custAgent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf1)
      .send({ email: 'cust@example.com', password: 'Password123!' });

    const opsAgent = request.agent(app);
    const csrf2 = getCsrfTokenFromRes(await opsAgent.get('/api/v1/auth/csrf'));
    await opsAgent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf2)
      .send({ email: 'ops@example.com', password: 'Password123!' });

    const mountApp = express();
    const cookieParser = (await import('cookie-parser')).default;
    mountApp.use(cookieParser());
    mountApp.use(requestIdMiddleware);
    mountApp.use('/rbac', rbacRouter);

    // Unauthenticated -> 401
    expect((await request(mountApp).get('/rbac/ops-only')).status).toBe(401);

    // Extract raw session cookies from agents
    const custCookies = (await custAgent.get('/api/v1/auth/me')).request.cookies;
    const opsCookies = (await opsAgent.get('/api/v1/auth/me')).request.cookies;

    // Customer accessing ops-only -> 403
    const custResp = await request(mountApp).get('/rbac/ops-only').set('Cookie', custCookies);
    expect(custResp.status).toBe(403);

    // Ops accessing ops-only -> 200
    const opsResp = await request(mountApp).get('/rbac/ops-only').set('Cookie', opsCookies);
    expect(opsResp.status).toBe(200);

    // Empty role list -> 403 default deny
    const denyResp = await request(mountApp).get('/rbac/default-deny').set('Cookie', opsCookies);
    expect(denyResp.status).toBe(403);
  });

  it('rate limits excessive authentication attempts and restricts CORS origins', async () => {
    const repo = new InMemoryIdentityRepository();
    const app = createApp({
      config: TEST_CONFIG,
      identityRepo: repo,
      enableHttpLogging: false,
      authRateLimitMax: 2,
      authRateLimitWindowMs: 60_000,
    });
    const agent = request.agent(app);
    const csrf = getCsrfTokenFromRes(await agent.get('/api/v1/auth/csrf'));

    // CORS checks
    const allowedCors = await request(app)
      .get('/api/v1/health/live')
      .set('Origin', 'http://localhost:5173');
    expect(allowedCors.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowedCors.headers['access-control-allow-credentials']).toBe('true');

    const disallowedCors = await request(app)
      .get('/api/v1/health/live')
      .set('Origin', 'https://untrusted.example.com');
    expect(disallowedCors.headers['access-control-allow-origin']).toBeUndefined();

    // Rate limit checks (max 2 attempts, 3rd returns 429)
    await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf)
      .send({ email: 'a@example.com', password: 'wrong' });
    await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf)
      .send({ email: 'a@example.com', password: 'wrong' });
    const third = await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf)
      .send({ email: 'a@example.com', password: 'wrong' });

    expect(third.status).toBe(429);
    expect(third.headers['retry-after']).toBeDefined();
    expect((third.body as { error: { code: string } }).error.code).toBe('RATE_LIMITED');
  });
});
