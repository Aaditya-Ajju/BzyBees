import argon2 from 'argon2';

const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
};

/**
 * Precomputed Argon2id hash used for constant-time dummy verification when
 * an account does not exist or is inactive (prevents email-enumeration timing).
 */
export const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=1$ox919pr3wv+3yDn2Ejocdw$kdA2xFZx7ez6JmAsZzfn2nCN6h30+tK/0F866zJbRXQ';

export async function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, ARGON2_OPTIONS);
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  return argon2.verify(hash, plain);
}
