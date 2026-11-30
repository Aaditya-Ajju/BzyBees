import { z } from 'zod';

export const HealthLiveDataSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
});

export type HealthLiveData = z.infer<typeof HealthLiveDataSchema>;

export const HealthReadyDataSchema = z.object({
  status: z.enum(['ready', 'degraded']),
  checks: z.object({
    mongodb: z.enum(['up', 'down']),
    replicaSet: z.enum(['ready', 'unavailable']),
  }),
});

export type HealthReadyData = z.infer<typeof HealthReadyDataSchema>;
