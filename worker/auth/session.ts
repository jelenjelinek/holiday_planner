import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE = 'hp_session';
export const SESSION_DAYS = 14;

export interface SessionClaims { email: string; name: string; picture?: string }

const key = (secret: string | undefined) => {
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be set to at least 32 characters');
  return new TextEncoder().encode(secret);
};

/** Short signed token for our own cookies (session and OAuth state). HS256 with SESSION_SECRET. */
export async function signToken(claims: Record<string, unknown>, secret: string | undefined, ttl: string): Promise<string> {
  return new SignJWT(claims).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime(ttl).sign(key(secret));
}

export async function verifyToken<T>(token: string | undefined, secret: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ['HS256'] });
    return payload as T;
  } catch {
    return null;
  }
}
