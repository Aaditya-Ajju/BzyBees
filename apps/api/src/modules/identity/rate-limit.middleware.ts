import type { NextFunction, Request, Response } from 'express';
import { sendError } from '../../common/envelope.js';

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  maxEntries?: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const { windowMs, maxRequests, maxEntries = 10_000 } = options;
  const buckets = new Map<string, Bucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = req.ip ?? 'unknown';

    if (buckets.size >= maxEntries && !buckets.has(key)) {
      for (const [entryKey, bucket] of buckets.entries()) {
        if (bucket.resetAt <= now) {
          buckets.delete(entryKey);
        }
      }
      if (buckets.size >= maxEntries) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey !== undefined) {
          buckets.delete(oldestKey);
        }
      }
    }

    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      sendError(req, res, 429, 'RATE_LIMITED', 'Too many requests, please try again later');
      return;
    }

    existing.count += 1;
    next();
  };
}
