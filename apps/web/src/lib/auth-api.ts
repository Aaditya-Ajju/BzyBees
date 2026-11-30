import {
  AuthUserResponseSchema,
  CsrfTokenResponseSchema,
  type LoginRequest,
  LogoutResponseSchema,
  MetaSchema,
  type PublicUser,
  type RegisterRequest,
} from '@bzybees/contracts';
import { z } from 'zod';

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

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const json: unknown = await res.json();
    const parsed = ErrorEnvelopeSchema.safeParse(json);
    if (parsed.success) {
      return parsed.data.error.message;
    }
  } catch {
    // Ignore JSON parse errors on non-JSON responses
  }
  return fallback;
}

export async function fetchCsrfToken(): Promise<string> {
  const res = await fetch(`${API_BASE_URL}/auth/csrf`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to initialize CSRF protection'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(CsrfTokenResponseSchema).parse(json).data.csrfToken;
}

export async function fetchCurrentUser(): Promise<PublicUser | null> {
  const res = await fetch(`${API_BASE_URL}/auth/me`, {
    credentials: 'include',
  });
  if (res.status === 401) {
    return null;
  }
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to load session'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(AuthUserResponseSchema).parse(json).data.user;
}

export async function loginWithPassword(input: LoginRequest): Promise<PublicUser> {
  const csrfToken = await fetchCsrfToken();
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Sign-in failed'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(AuthUserResponseSchema).parse(json).data.user;
}

export async function registerCustomer(input: RegisterRequest): Promise<PublicUser> {
  const csrfToken = await fetchCsrfToken();
  const res = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Registration failed'));
  }
  const json: unknown = await res.json();
  return successEnvelopeSchema(AuthUserResponseSchema).parse(json).data.user;
}

export async function logoutSession(): Promise<void> {
  const csrfToken = await fetchCsrfToken();
  const res = await fetch(`${API_BASE_URL}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'X-CSRF-Token': csrfToken,
    },
  });
  if (!res.ok && res.status !== 401) {
    throw new Error(await parseErrorMessage(res, 'Sign-out failed'));
  }
  if (res.ok) {
    const json: unknown = await res.json();
    successEnvelopeSchema(LogoutResponseSchema).parse(json);
  }
}
