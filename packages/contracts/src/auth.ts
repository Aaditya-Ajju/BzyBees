import { z } from 'zod';
import { ALL_ROLES, type Role } from './roles.js';

export const EmailSchema = z.string().trim().toLowerCase().email().max(254);

export const PasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');

export const RegisterRequestSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
  displayName: z.string().trim().min(2, 'Display name is required').max(80),
});

export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, 'Password is required').max(128),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RoleSchema = z.enum(ALL_ROLES as [Role, ...Role[]]);

export const PublicUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().email().nullable(),
  displayName: z.string(),
  roles: z.array(RoleSchema),
});

export type PublicUser = z.infer<typeof PublicUserSchema>;

export const AuthUserResponseSchema = z.object({
  user: PublicUserSchema,
});

export type AuthUserResponse = z.infer<typeof AuthUserResponseSchema>;

export const CsrfTokenResponseSchema = z.object({
  csrfToken: z.string().min(1),
});

export type CsrfTokenResponse = z.infer<typeof CsrfTokenResponseSchema>;

export const LogoutResponseSchema = z.object({
  loggedOut: z.literal(true),
});

export type LogoutResponse = z.infer<typeof LogoutResponseSchema>;
