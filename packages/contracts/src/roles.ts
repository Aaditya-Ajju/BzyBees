/**
 * BzyBees platform roles — server-side enforced (ADR-04).
 *
 * Roles are stored in the `userRoles` MongoDB collection and checked
 * server-side on every protected request via Express RBAC middleware.
 * Never trust client-supplied role claims.
 */
export const ROLES = {
  CUSTOMER: 'customer',
  PARTNER: 'partner',
  VENDOR: 'vendor',
  OPS: 'ops',
  SUPPORT: 'support',
  FINANCE: 'finance',
  ADMIN: 'admin',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ALL_ROLES: Role[] = Object.values(ROLES);

/**
 * Portal-level role groupings for route guards.
 * Never grant access based on these sets without also checking
 * the specific resource ownership on the server.
 */
export const PORTAL_ROLES = {
  customer: [ROLES.CUSTOMER] as Role[],
  vendor: [ROLES.VENDOR] as Role[],
  partner: [ROLES.PARTNER] as Role[],
  ops: [ROLES.OPS, ROLES.SUPPORT, ROLES.FINANCE, ROLES.ADMIN] as Role[],
} as const;
