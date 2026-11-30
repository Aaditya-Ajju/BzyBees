import { z } from 'zod';

const DEV_FALLBACK_MONGO_URI = 'mongodb://localhost:27017/bzybees?replicaSet=rs0';
const DEV_FALLBACK_CORS_ORIGIN = 'http://localhost:5173';
const DEV_FALLBACK_CSRF_SECRET = 'dev-only-csrf-secret-change-in-production-32bytes';

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    MONGODB_URI: z.string().trim().min(1).optional(),
    CORS_ORIGIN: z.string().trim().optional(),
    CSRF_SECRET: z.string().min(32).optional(),
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(24),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => (val === undefined ? undefined : val === 'true')),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
  })
  .superRefine((val, ctx) => {
    const isProd = val.NODE_ENV === 'production';

    if (isProd && !val.MONGODB_URI) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGODB_URI'],
        message: 'MONGODB_URI is required in production',
      });
    }

    if (isProd && !val.CORS_ORIGIN) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGIN'],
        message: 'CORS_ORIGIN is required in production',
      });
    }

    if (isProd && !val.CSRF_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CSRF_SECRET'],
        message: 'CSRF_SECRET (minimum 32 characters) is required in production',
      });
    }

    const effectiveCors = val.CORS_ORIGIN ?? (isProd ? '' : DEV_FALLBACK_CORS_ORIGIN);
    const origins = parseCorsOrigins(effectiveCors);
    if (origins.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGIN'],
        message: 'CORS_ORIGIN must include at least one explicit non-wildcard origin',
      });
    }

    const isSecure = val.COOKIE_SECURE ?? isProd;
    if (val.COOKIE_SAME_SITE === 'none' && !isSecure) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SAME_SITE'],
        message: 'COOKIE_SAME_SITE=none requires COOKIE_SECURE=true',
      });
    }
  });

export interface ApiConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  mongodbUri: string;
  corsOrigins: string[];
  csrfSecret: string;
  trustProxy: number;
  sessionTtlMs: number;
  cookieSameSite: 'lax' | 'strict' | 'none';
  cookieSecure: boolean;
  logLevel: string;
}

export function parseCorsOrigins(
  raw = process.env['CORS_ORIGIN'] ?? DEV_FALLBACK_CORS_ORIGIN,
): string[] {
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0 && origin !== '*');
}

export function loadApiConfig(env: Record<string, string | undefined> = process.env): ApiConfig {
  const parsed = EnvSchema.parse(env);
  const cookieSecure = parsed.COOKIE_SECURE ?? parsed.NODE_ENV === 'production';

  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    mongodbUri: parsed.MONGODB_URI ?? DEV_FALLBACK_MONGO_URI,
    corsOrigins: parseCorsOrigins(parsed.CORS_ORIGIN ?? DEV_FALLBACK_CORS_ORIGIN),
    csrfSecret: parsed.CSRF_SECRET ?? DEV_FALLBACK_CSRF_SECRET,
    trustProxy: parsed.TRUST_PROXY,
    sessionTtlMs: parsed.SESSION_TTL_HOURS * 60 * 60 * 1000,
    cookieSameSite: parsed.COOKIE_SAME_SITE,
    cookieSecure,
    logLevel: parsed.LOG_LEVEL,
  };
}
