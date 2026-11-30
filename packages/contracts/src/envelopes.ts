import { z } from 'zod';

/**
 * Standard API envelope shapes.
 *
 * Success:  { data: T, meta: { requestId, timestamp } }
 * Error:    { error: { code, message, details? }, meta: { requestId, timestamp } }
 *
 * All API responses must use these envelopes — never return raw objects.
 */

export const MetaSchema = z.object({
  requestId: z.string().uuid(),
  timestamp: z.string().datetime(),
});

export type Meta = z.infer<typeof MetaSchema>;

export function successEnvelope<T>(data: T, meta: Meta) {
  return { data, meta } as const;
}

export function errorEnvelope(
  code: string,
  message: string,
  meta: Meta,
  details?: unknown,
) {
  return { error: { code, message, ...(details !== undefined ? { details } : {}) }, meta } as const;
}

export type SuccessEnvelope<T> = ReturnType<typeof successEnvelope<T>>;
export type ErrorEnvelope = ReturnType<typeof errorEnvelope>;
