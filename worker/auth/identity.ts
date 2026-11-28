import type { Bindings } from '../env';

/** True only for verified addresses of the allowed company domain, e.g. name@maptiler.com. */
export function isAllowedEmail(email: string | undefined | null, domain: string): boolean {
  if (!email) return false;
  const e = email.trim().toLowerCase();
  const d = domain.trim().toLowerCase();
  return e.endsWith('@' + d) && e.indexOf('@') === e.length - d.length - 1 && e.length > d.length + 1;
}

/** Managers are listed in the MANAGER_EMAILS secret so their addresses never live in the public repo. */
export function isManagerEmail(email: string, env: Pick<Bindings, 'MANAGER_EMAILS'>): boolean {
  const list = (env.MANAGER_EMAILS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}

export const isLocalHost = (url: string) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
