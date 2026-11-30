import {
  type AssignParcelPartnerRequest,
  type CreateParcelOrderRequest,
  MetaSchema,
  type ParcelOrderPublic,
  ParcelOrderPublicSchema,
  type UpdateParcelStatusRequest,
} from '@bzybees/contracts';
import { z } from 'zod';
import { fetchCsrfToken } from './auth-api.js';

const API_BASE_URL =
  (import.meta.env['VITE_API_BASE_URL'] as string | undefined) ?? 'http://localhost:4000/api/v1';

const ErrorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
  meta: MetaSchema,
});

function successEnvelopeSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    data: dataSchema,
    meta: MetaSchema,
  });
}

async function parseApiError(res: Response, fallback: string): Promise<string> {
  try {
    const json: unknown = await res.json();
    const parsed = ErrorEnvelopeSchema.safeParse(json);
    if (parsed.success) {
      return parsed.data.error.message;
    }
  } catch {
    // Ignore invalid JSON
  }
  return fallback;
}

export async function createParcelOrder(
  input: CreateParcelOrderRequest,
): Promise<ParcelOrderPublic> {
  const csrfToken = await fetchCsrfToken();
  const res = await fetch(`${API_BASE_URL}/parcel/orders`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to create parcel request'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ order: ParcelOrderPublicSchema })).parse(json).data.order;
}

export async function listCustomerParcelOrders(): Promise<ParcelOrderPublic[]> {
  const res = await fetch(`${API_BASE_URL}/parcel/orders`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to load parcel orders'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ orders: z.array(ParcelOrderPublicSchema) })).parse(json)
    .data.orders;
}

export async function listPartnerParcelOrders(): Promise<ParcelOrderPublic[]> {
  const res = await fetch(`${API_BASE_URL}/parcel/partner/orders`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to load assigned deliveries'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ orders: z.array(ParcelOrderPublicSchema) })).parse(json)
    .data.orders;
}

export async function listOpsParcelOrders(): Promise<ParcelOrderPublic[]> {
  const res = await fetch(`${API_BASE_URL}/parcel/ops/orders`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to load ops parcel queue'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ orders: z.array(ParcelOrderPublicSchema) })).parse(json)
    .data.orders;
}

export async function assignParcelPartner(
  orderId: string,
  input: AssignParcelPartnerRequest,
): Promise<ParcelOrderPublic> {
  const csrfToken = await fetchCsrfToken();
  const res = await fetch(`${API_BASE_URL}/parcel/ops/orders/${encodeURIComponent(orderId)}/assign`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to assign delivery partner'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ order: ParcelOrderPublicSchema })).parse(json).data.order;
}

export async function updateParcelOrderStatus(
  orderId: string,
  input: UpdateParcelStatusRequest,
): Promise<ParcelOrderPublic> {
  const csrfToken = await fetchCsrfToken();
  const res = await fetch(`${API_BASE_URL}/parcel/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to update parcel status'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ order: ParcelOrderPublicSchema })).parse(json).data.order;
}
