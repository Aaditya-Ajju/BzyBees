import { describe, expect, it } from 'vitest';
import {
  ALL_ROLES,
  errorEnvelope,
  HealthLiveDataSchema,
  HealthReadyDataSchema,
  MetaSchema,
  PORTAL_ROLES,
  ROLES,
  successEnvelope,
} from '../index.js';

describe('contracts', () => {
  it('builds valid success and error envelopes', () => {
    const meta = {
      requestId: '550e8400-e29b-41d4-a716-446655440000',
      timestamp: '2026-11-30T12:00:00.000Z',
    };

    expect(MetaSchema.parse(meta)).toEqual(meta);
    expect(successEnvelope({ ok: true }, meta)).toEqual({
      data: { ok: true },
      meta,
    });
    expect(errorEnvelope('VALIDATION_ERROR', 'Invalid input', meta, [{ path: 'email' }])).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: [{ path: 'email' }],
      },
      meta,
    });
    expect(errorEnvelope('NOT_FOUND', 'Missing', meta)).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Missing',
      },
      meta,
    });
  });

  it('defines all 7 platform roles and portal groupings', () => {
    expect(ALL_ROLES).toHaveLength(7);
    expect(PORTAL_ROLES.ops).toContain(ROLES.ADMIN);
    expect(PORTAL_ROLES.customer).toEqual([ROLES.CUSTOMER]);
    expect(PORTAL_ROLES.vendor).toEqual([ROLES.VENDOR]);
    expect(PORTAL_ROLES.partner).toEqual([ROLES.PARTNER]);
  });

  it('validates health schemas', () => {
    expect(HealthLiveDataSchema.parse({ status: 'ok', service: 'bzybees-api' })).toEqual({
      status: 'ok',
      service: 'bzybees-api',
    });

    expect(
      HealthReadyDataSchema.parse({
        status: 'ready',
        checks: { mongodb: 'up', replicaSet: 'ready' },
      }),
    ).toEqual({
      status: 'ready',
      checks: { mongodb: 'up', replicaSet: 'ready' },
    });
  });
});
