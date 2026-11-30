import crypto from 'node:crypto';
import type { CookieOptions, Response } from 'express';
import type { ApiConfig } from '../../common/env.js';

export const SESSION_COOKIE_NAME = 'bzybees_session';
export const CSRF_COOKIE_NAME = 'bzybees_csrf';

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function signCsrfPayload(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

export function createSignedCsrfToken(
  sessionTokenHash: string | null,
  csrfSecret: string,
): string {
  const scope = sessionTokenHash ?? 'anon';
  const nonce = crypto.randomBytes(16).toString('base64url');
  const payload = `${scope}.${nonce}`;
  const sig = signCsrfPayload(payload, csrfSecret);
  return `${payload}.${sig}`;
}

export function verifySignedCsrfToken(
  token: string,
  sessionTokenHash: string | null,
  csrfSecret: string,
): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return false;
  }
  const [scope, nonce, sig] = parts;
  if (!scope || !nonce || !sig) {
    return false;
  }

  const expectedScope = sessionTokenHash ?? 'anon';
  if (!timingSafeMatch(scope, expectedScope)) {
    return false;
  }

  const expectedSig = signCsrfPayload(`${scope}.${nonce}`, csrfSecret);
  return timingSafeMatch(sig, expectedSig);
}

export function sessionCookieOptions(config: ApiConfig): CookieOptions {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: '/',
    maxAge: config.sessionTtlMs,
  };
}

export function csrfCookieOptions(config: ApiConfig): CookieOptions {
  return {
    httpOnly: false,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: '/',
    maxAge: config.sessionTtlMs,
  };
}

export function setSessionCookie(res: Response, token: string, config: ApiConfig): void {
  res.cookie(SESSION_COOKIE_NAME, token, sessionCookieOptions(config));
}

export function clearSessionCookie(res: Response, config: ApiConfig): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: '/',
  });
}

export function setCsrfCookie(res: Response, token: string, config: ApiConfig): void {
  res.cookie(CSRF_COOKIE_NAME, token, csrfCookieOptions(config));
}

export function clearCsrfCookie(res: Response, config: ApiConfig): void {
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: '/',
  });
}
