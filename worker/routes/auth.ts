import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { API_BASE_PATH, APP_BASE_PATH, APP_ROOT } from '../../shared/constants';
import type { AppEnv } from '../env';
import { ACCESS_LOGOUT_PATH } from '../auth/access';
import { exchangeCode, googleAuthUrl, pkceChallenge, randomToken, verifyGoogleIdToken } from '../auth/google';
import { isAllowedEmail, isLocalHost } from '../auth/identity';
import { safeReturnPath } from '../auth/returnPath';
import { DEV_COOKIE, requireCsrfHeader } from '../auth/middleware';
import { SESSION_COOKIE, SESSION_DAYS, signToken, verifyToken } from '../auth/session';

const OAUTH_COOKIE = 'hp_oauth';
/** Session cookies cover the whole app; the OAuth state cookie only the sign-in endpoints. */
const COOKIE_PATH = APP_BASE_PATH || '/';
const OAUTH_COOKIE_PATH = API_BASE_PATH + '/auth';
/** Google's redirect URI: PUBLIC_BASE_URL is the origin, e.g. https://skiing.maptiler.dev. */
const callbackUrl = (publicBaseUrl: string) => publicBaseUrl.replace(/\/+$/, '') + API_BASE_PATH + '/auth/callback';

export const auth = new Hono<AppEnv>();

// Step 1: redirect the browser to Google.
auth.get('/login', async (c) => {
  const env = c.env;
  if (env.AUTH_MODE !== 'google') return c.redirect(APP_ROOT);
  if (!env.GOOGLE_CLIENT_ID) return c.text('Google sign-in is not configured', 500);
  const state = randomToken();
  const verifier = randomToken();
  const returnTo = safeReturnPath(c.req.query('returnTo'));
  setCookie(c, OAUTH_COOKIE, await signToken({ state, verifier, returnTo }, env.SESSION_SECRET, '10m'), {
    path: OAUTH_COOKIE_PATH, httpOnly: true, secure: true, sameSite: 'Lax', maxAge: 600,
  });
  return c.redirect(
    googleAuthUrl({
      clientId: env.GOOGLE_CLIENT_ID,
      redirectUri: callbackUrl(env.PUBLIC_BASE_URL),
      state,
      challenge: await pkceChallenge(verifier),
      domain: env.ALLOWED_EMAIL_DOMAIN,
    }),
  );
});

// Step 2: Google redirects back with ?code&state; verify and start our own session.
auth.get('/callback', async (c) => {
  const env = c.env;
  const saved = await verifyToken<{ state: string; verifier: string; returnTo: string }>(getCookie(c, OAUTH_COOKIE), env.SESSION_SECRET);
  deleteCookie(c, OAUTH_COOKIE, { path: OAUTH_COOKIE_PATH });
  const code = c.req.query('code');
  if (!saved || !code || c.req.query('state') !== saved.state || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return c.redirect(APP_ROOT + '?login=failed');
  }
  try {
    const idToken = await exchangeCode({
      code, verifier: saved.verifier, clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET,
      redirectUri: callbackUrl(env.PUBLIC_BASE_URL),
    });
    const who = await verifyGoogleIdToken(idToken, env.GOOGLE_CLIENT_ID, env.ALLOWED_EMAIL_DOMAIN);
    setCookie(c, SESSION_COOKIE, await signToken(who as unknown as Record<string, unknown>, env.SESSION_SECRET, `${SESSION_DAYS}d`), {
      path: COOKIE_PATH, httpOnly: true, secure: true, sameSite: 'Lax', maxAge: SESSION_DAYS * 86400,
    });
    return c.redirect(safeReturnPath(saved.returnTo));
  } catch {
    return c.redirect(APP_ROOT + '?login=denied');
  }
});

auth.post('/logout', requireCsrfHeader, (c) => {
  deleteCookie(c, SESSION_COOKIE, { path: COOKIE_PATH });
  deleteCookie(c, DEV_COOKIE, { path: COOKIE_PATH });
  // With Cloudflare Access the session lives at Access; the client then navigates to /cdn-cgi/access/logout.
  return c.json({ ok: true, accessLogout: c.env.AUTH_MODE === 'access' ? ACCESS_LOGOUT_PATH : null });
});

// Local development only: pick who you are (e.g. switch between a manager and an attendee).
auth.post('/dev-login', requireCsrfHeader, async (c) => {
  if (c.env.AUTH_MODE !== 'dev' || !isLocalHost(c.req.url)) return c.json({ error: 'not available' }, 404);
  const { email } = await c.req.json<{ email?: string }>();
  if (!isAllowedEmail(email, c.env.ALLOWED_EMAIL_DOMAIN)) return c.json({ error: 'email must be in the company domain' }, 400);
  setCookie(c, DEV_COOKIE, email!.toLowerCase(), { path: COOKIE_PATH, httpOnly: true, sameSite: 'Lax' });
  return c.json({ ok: true });
});
