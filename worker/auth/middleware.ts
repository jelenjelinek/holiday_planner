import type { Context, MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import type { AppEnv } from '../env';
import { ACCESS_JWT_HEADER, verifyAccessJwt } from './access';
import { isAllowedEmail, isLocalHost, isManagerEmail } from './identity';
import { SESSION_COOKIE, verifyToken, type SessionClaims } from './session';

export const DEV_COOKIE = 'hp_dev_email';

/** Resolves the signed-in user for the configured AUTH_MODE, or null. */
export async function resolveUser(c: Context<AppEnv>) {
  const env = c.env;
  const domain = env.ALLOWED_EMAIL_DOMAIN;
  let who: { email: string; name: string; picture?: string } | null = null;

  if (env.AUTH_MODE === 'dev') {
    // Local development only: never trust this mode on a real hostname.
    if (!isLocalHost(c.req.url)) return null;
    const email = (getCookie(c, DEV_COOKIE) || env.DEV_USER_EMAIL || '').toLowerCase();
    if (isAllowedEmail(email, domain)) who = { email, name: email.split('@')[0] };
  } else if (env.AUTH_MODE === 'access') {
    if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) {
      console.error('AUTH_MODE=access needs the ACCESS_TEAM_DOMAIN and ACCESS_AUD secrets');
      return null;
    }
    who = await verifyAccessJwt(c.req.header(ACCESS_JWT_HEADER), env.ACCESS_TEAM_DOMAIN, env.ACCESS_AUD, domain);
  } else {
    const s = await verifyToken<SessionClaims>(getCookie(c, SESSION_COOKIE), env.SESSION_SECRET);
    if (s && isAllowedEmail(s.email, domain)) who = { email: s.email, name: s.name, picture: s.picture };
  }
  return who ? { ...who, isManager: isManagerEmail(who.email, env) } : null;
}

export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = await resolveUser(c);
  // With Access the app has no login page of its own: the client offers to sign in again (a reload goes through Access).
  if (!user) return c.json({ error: c.env.AUTH_MODE === 'access' ? 'access_required' : 'unauthenticated' }, 401);
  c.set('user', user);
  await next();
};

export const requireManager: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.get('user')?.isManager) return c.json({ error: 'forbidden' }, 403);
  await next();
};

/** CSRF guard: state-changing requests must carry this header, which cross-site forms cannot set. */
export const CSRF_HEADER = 'x-holiday-planner';
export const requireCsrfHeader: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method) && c.req.header(CSRF_HEADER) !== '1') {
    return c.json({ error: 'missing csrf header' }, 403);
  }
  await next();
};
