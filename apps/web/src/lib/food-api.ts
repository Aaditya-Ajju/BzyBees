import {
  type AssignFoodPartnerRequest,
  type CreateFoodOrderRequest,
  type FoodOrderPublic,
  FoodOrderPublicSchema,
  type MenuItemPublic,
  MenuItemPublicSchema,
  MetaSchema,
  type UpdateFoodStatusRequest,
  type VendorPublic,
  VendorPublicSchema,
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

export async function listVendors(): Promise<VendorPublic[]> {
  const res = await fetch(`${API_BASE_URL}/food/vendors`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to load restaurants'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ vendors: z.array(VendorPublicSchema) })).parse(json).data
    .vendors;
}

export async function getVendorMenu(
  vendorId: string,
): Promise<{ vendor: VendorPublic; items: MenuItemPublic[] }> {
  const res = await fetch(`${API_BASE_URL}/food/vendors/${encodeURIComponent(vendorId)}/menu`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to load restaurant menu'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(
    z.object({
      vendor: VendorPublicSchema,
      items: z.array(MenuItemPublicSchema),
    }),
  ).parse(json).data;
}

export async function createFoodOrder(input: CreateFoodOrderRequest): Promise<FoodOrderPublic> {
  const csrfToken = await fetchCsrfToken();
  const res = await fetch(`${API_BASE_URL}/food/orders`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to place food order'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ order: FoodOrderPublicSchema })).parse(json).data.order;
}

export async function listCustomerFoodOrders(): Promise<FoodOrderPublic[]> {
  const res = await fetch(`${API_BASE_URL}/food/orders`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to load food orders'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ orders: z.array(FoodOrderPublicSchema) })).parse(json)
    .data.orders;
}

export async function listVendorFoodOrders(): Promise<FoodOrderPublic[]> {
  const res = await fetch(`${API_BASE_URL}/food/vendor/orders`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to load restaurant orders'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ orders: z.array(FoodOrderPublicSchema) })).parse(json)
    .data.orders;
}

export async function listPartnerFoodOrders(): Promise<FoodOrderPublic[]> {
  const res = await fetch(`${API_BASE_URL}/food/partner/orders`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to load assigned food deliveries'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ orders: z.array(FoodOrderPublicSchema) })).parse(json)
    .data.orders;
}

export async function listOpsFoodOrders(): Promise<FoodOrderPublic[]> {
  const res = await fetch(`${API_BASE_URL}/food/ops/orders`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to load ops food queue'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ orders: z.array(FoodOrderPublicSchema) })).parse(json)
    .data.orders;
}

export async function assignFoodPartner(
  orderId: string,
  input: AssignFoodPartnerRequest,
): Promise<FoodOrderPublic> {
  const csrfToken = await fetchCsrfToken();
  const res = await fetch(`${API_BASE_URL}/food/ops/orders/${encodeURIComponent(orderId)}/assign`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to assign partner'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ order: FoodOrderPublicSchema })).parse(json).data.order;
}

export async function updateFoodOrderStatus(
  orderId: string,
  input: UpdateFoodStatusRequest,
): Promise<FoodOrderPublic> {
  const csrfToken = await fetchCsrfToken();
  const res = await fetch(`${API_BASE_URL}/food/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to update food order status'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(z.object({ order: FoodOrderPublicSchema })).parse(json).data.order;
}
