import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createLogger, scrubSecretsFromString } from '../common/logger.js';

describe('logger redaction', () => {
  it('redacts top-level, nested, and deeply nested secrets plus MongoDB URIs and Bearer tokens', () => {
    const chunks: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _encoding, callback) {
        chunks.push(chunk.toString('utf8'));
        callback();
      },
    });

    const testLogger = createLogger('info', stream);

    testLogger.info(
      {
        password: 'plain-password-123',
        passwordHash: '$argon2id$v=19$m=65536,t=3,p=1$abc$def',
        sessionId: 'sess-secret-id',
        token: 'opaque-session-token',
        nested: {
          deeper: {
            password: 'deep-password-456',
            token: 'deep-token-789',
            secret: 'deep-secret-000',
          },
        },
        req: {
          headers: {
            authorization: 'Bearer top-secret-jwt',
            cookie: 'bzybees_session=secret-cookie-val',
            'x-csrf-token': 'secret-csrf-val',
          },
          body: {
            email: 'user@example.com',
            password: 'body-password-123',
          },
        },
        res: {
          headers: {
            'set-cookie': ['bzybees_session=new-secret; HttpOnly'],
          },
        },
      },
      'auth event',
    );

    const dbErr = new Error(
      'connect failed for mongodb+srv://admin:SuperSecretPass@cluster0.example.mongodb.net/bzybees',
    );
    testLogger.error({ err: dbErr }, 'db failure');

    const output = chunks.join('\n');

    expect(output).not.toContain('plain-password-123');
    expect(output).not.toContain('deep-password-456');
    expect(output).not.toContain('deep-token-789');
    expect(output).not.toContain('deep-secret-000');
    expect(output).not.toContain('body-password-123');
    expect(output).not.toContain('user@example.com');
    expect(output).not.toContain('$argon2id$');
    expect(output).not.toContain('sess-secret-id');
    expect(output).not.toContain('opaque-session-token');
    expect(output).not.toContain('top-secret-jwt');
    expect(output).not.toContain('secret-cookie-val');
    expect(output).not.toContain('secret-csrf-val');
    expect(output).not.toContain('new-secret');
    expect(output).not.toContain('SuperSecretPass');
    expect(output).toContain('[REDACTED]');
    expect(output).toContain('[REDACTED_URI]');

    expect(scrubSecretsFromString('Bearer my-secret-token-value')).toBe('Bearer [REDACTED]');
  });
});
