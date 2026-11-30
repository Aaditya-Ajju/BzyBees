import pino, { type DestinationStream } from 'pino';

export const REDACT_PATHS = [
  'password',
  'passwordHash',
  'token',
  'tokenHash',
  'sessionId',
  'csrfToken',
  'cookie',
  'secret',
  'mongodbUri',
  'connectionString',
  'otp',
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-csrf-token"]',
  'req.body',
  'req.body.*',
  'res.headers["set-cookie"]',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.tokenHash',
  '*.sessionId',
  '*.csrfToken',
  '*.otp',
  '*.secret',
  '*.mongodbUri',
  '*.connectionString',
  '*.*.password',
  '*.*.passwordHash',
  '*.*.token',
  '*.*.tokenHash',
  '*.*.sessionId',
  '*.*.csrfToken',
  '*.*.otp',
  '*.*.secret',
  '*.*.mongodbUri',
  '*.*.connectionString',
];

const MONGO_URI_PATTERN = /mongodb(?:\+srv)?:\/\/[^\s"'`]+/gi;
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;

export function scrubSecretsFromString(input: string): string {
  return input
    .replace(MONGO_URI_PATTERN, '[REDACTED_URI]')
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]');
}

function sanitizeErrorForLog(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return {
      type: err.name,
      message: scrubSecretsFromString(err.message),
      ...(err.stack ? { stack: scrubSecretsFromString(err.stack) } : {}),
    };
  }
  return { message: scrubSecretsFromString(String(err)) };
}

export function createLogger(
  level = process.env['LOG_LEVEL'] ?? 'info',
  destination?: DestinationStream,
) {
  const options: pino.LoggerOptions = {
    level,
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
    serializers: {
      err: sanitizeErrorForLog,
    },
  };

  return destination ? pino(options, destination) : pino(options);
}

export const logger = createLogger();
