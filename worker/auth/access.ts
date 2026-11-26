// Optional alternative to Google sign-in: Cloudflare Zero Trust Access in front of the route.
// Access performs the Google login; the Worker only verifies the signed assertion it forwards.
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { isAllowedEmail } from './identity';

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

export async function verifyAccessJwt(token: string | undefined, teamDomain: string, aud: string, domain: string) {
  if (!token) return null;
  const issuer = `https://${teamDomain}`;
  let jwks = jwksCache.get(issuer);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    jwksCache.set(issuer, jwks);
  }
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer, audience: aud });
    const email = String(payload.email ?? '').toLowerCase();
    return isAllowedEmail(email, domain) ? { email, name: email } : null;
  } catch {
    return null;
  }
}
