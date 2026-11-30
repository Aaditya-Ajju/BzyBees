import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp, parseCorsOrigins } from '../app.js';
import { AppError, errorHandler } from '../common/error-handler.js';
import { requestIdMiddleware } from '../common/request-id.js';
import { validateBody, validateQuery } from '../common/validate.js';

interface EnvelopeResponse {
  data?: Record<string, unknown>;
  error?: {
    code: string;
    message: string;
    details?: unknown[];
  };
  meta: {
    requestId: string;
    timestamp: string;
  };
}

describe('API foundation', () => {
  it('returns 200 and standard envelope on /api/v1/health/live', async () => {
    const app = createApp({ enableHttpLogging: false });
    const res = await request(app).get('/api/v1/health/live');
    const body = res.body as EnvelopeResponse;

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeDefined();
    expect(body.data).toEqual({ status: 'ok', service: 'bzybees-api' });
    expect(body.meta.requestId).toBe(res.headers['x-request-id']);
    expect(body.meta.timestamp).toBeTypeOf('string');
  });

  it('returns 200 on /api/v1/health/ready when MongoDB and replica set are ready', async () => {
    const app = createApp({
      enableHttpLogging: false,
      checkReadiness: () => Promise.resolve({ mongodb: 'up', replicaSet: 'ready' }),
    });

    const res = await request(app).get('/api/v1/health/ready');
    const body = res.body as EnvelopeResponse;

    expect(res.status).toBe(200);
    expect(body.data).toEqual({
      status: 'ready',
      checks: { mongodb: 'up', replicaSet: 'ready' },
    });
  });

  it('returns 503 on /api/v1/health/ready when replica set is unavailable', async () => {
    const app = createApp({
      enableHttpLogging: false,
      checkReadiness: () => Promise.resolve({ mongodb: 'up', replicaSet: 'unavailable' }),
    });

    const res = await request(app).get('/api/v1/health/ready');
    const body = res.body as EnvelopeResponse;

    expect(res.status).toBe(503);
    expect(body.data).toEqual({
      status: 'degraded',
      checks: { mongodb: 'up', replicaSet: 'unavailable' },
    });
  });

  it('returns 404 with standard error envelope for unknown routes', async () => {
    const app = createApp({ enableHttpLogging: false });
    const res = await request(app).get('/api/v1/unknown-route');
    const body = res.body as EnvelopeResponse;

    expect(res.status).toBe(404);
    expect(body.error?.code).toBe('NOT_FOUND');
    expect(body.meta.requestId).toBeDefined();
  });

  it('validates request body and query with Zod middleware', async () => {
    const testApp = express();
    testApp.use(express.json());
    testApp.use(requestIdMiddleware);

    const BodySchema = z.object({
      name: z.string().min(2),
      count: z.number().int().positive(),
    });
    const QuerySchema = z.object({
      page: z.coerce.number().int().min(1),
    });

    testApp.post('/items', validateBody(BodySchema), (req, res) => {
      res.status(201).json({ data: req.body as unknown, meta: { requestId: req.requestId } });
    });

    testApp.get('/items', validateQuery(QuerySchema), (req, res) => {
      res.status(200).json({ data: req.query, meta: { requestId: req.requestId } });
    });

    testApp.get('/boom', () => {
      throw new AppError(409, 'CONFLICT', 'Duplicate');
    });

    testApp.get('/crash', () => {
      throw new Error('sensitive db connection string');
    });

    testApp.use(errorHandler);

    const invalidBody = await request(testApp).post('/items').send({ name: 'a', count: -1 });
    const invalidBodyJson = invalidBody.body as EnvelopeResponse;
    expect(invalidBody.status).toBe(400);
    expect(invalidBodyJson.error?.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(invalidBodyJson.error?.details)).toBe(true);

    const validBody = await request(testApp).post('/items').send({ name: 'Parcel', count: 2 });
    expect(validBody.status).toBe(201);

    const invalidQuery = await request(testApp).get('/items?page=0');
    expect(invalidQuery.status).toBe(400);

    const appErr = await request(testApp).get('/boom');
    expect(appErr.status).toBe(409);
    expect((appErr.body as EnvelopeResponse).error?.code).toBe('CONFLICT');

    const crashErr = await request(testApp).get('/crash');
    expect(crashErr.status).toBe(500);
    expect((crashErr.body as EnvelopeResponse).error?.message).toBe('An unexpected error occurred');
  });

  it('strips wildcard from CORS origins', () => {
    expect(parseCorsOrigins('http://localhost:5173, *, https://example.com')).toEqual([
      'http://localhost:5173',
      'https://example.com',
    ]);
  });
});
