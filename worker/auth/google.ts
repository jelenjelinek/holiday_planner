// "Sign in with Google" implemented directly (OpenID Connect authorization code flow with PKCE).
// The hd parameter is only a hint for Google's account picker; the domain is enforced on the server
// by checking the verified ID token (hd claim + email) in verifyGoogleIdToken().
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { isAllowedEmail } from './identity';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const randomToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

export async function pkceChallenge(verifier: string) {
  return b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
}

export function googleAuthUrl(o: { clientId: string; redirectUri: string; state: string; challenge: string; domain: string }) {
  const u = new URL(AUTH_URL);
  u.search = new URLSearchParams({
    client_id: o.clientId,
    redirect_uri: o.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state: o.state,
    code_challenge: o.challenge,
    code_challenge_method: 'S256',
    hd: o.domain,
    prompt: 'select_account',
  }).toString();
  return u.toString();
}

export async function exchangeCode(o: { code: string; verifier: string; clientId: string; clientSecret: string; redirectUri: string }) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: o.code,
      code_verifier: o.verifier,
      client_id: o.clientId,
      client_secret: o.clientSecret,
      redirect_uri: o.redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) throw new Error(`Google token exchange failed: ${res.status}`);
  const body = (await res.json()) as { id_token?: string };
  if (!body.id_token) throw new Error('Google returned no id_token');
  return body.id_token;
}

export interface GoogleIdentity { email: string; name: string; picture?: string }

/** Verifies signature, issuer, audience and expiry, then requires a verified email in the company domain. */
export async function verifyGoogleIdToken(idToken: string, clientId: string, domain: string): Promise<GoogleIdentity> {
  const { payload } = await jwtVerify(idToken, JWKS, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: clientId,
  });
  const email = String(payload.email ?? '').toLowerCase();
  if (payload.email_verified !== true) throw new Error('Email not verified');
  if (payload.hd !== domain || !isAllowedEmail(email, domain)) throw new Error('Account is not in the company domain');
  return { email, name: String(payload.name ?? email), picture: typeof payload.picture === 'string' ? payload.picture : undefined };
}
