import {
  type HealthLiveData,
  HealthLiveDataSchema,
  type HealthReadyData,
  HealthReadyDataSchema,
  MetaSchema,
} from '@bzybees/contracts';
import { z } from 'zod';

const API_BASE_URL =
  (import.meta.env['VITE_API_BASE_URL'] as string | undefined) ?? 'http://localhost:4000/api/v1';

function envelopeSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    data: dataSchema,
    meta: MetaSchema,
  });
}

export async function fetchHealthLive(): Promise<HealthLiveData> {
  const res = await fetch(`${API_BASE_URL}/health/live`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(`Live check failed (${String(res.status)})`);
  }
  const json: unknown = await res.json();
  return envelopeSchema(HealthLiveDataSchema).parse(json).data;
}

export async function fetchHealthReady(): Promise<{
  httpStatus: number;
  data: HealthReadyData;
}> {
  const res = await fetch(`${API_BASE_URL}/health/ready`, {
    credentials: 'include',
  });
  const json: unknown = await res.json();
  const parsed = envelopeSchema(HealthReadyDataSchema).parse(json);
  return {
    httpStatus: res.status,
    data: parsed.data,
  };
}
