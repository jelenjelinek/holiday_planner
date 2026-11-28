// Tiny fetch wrapper for the Worker API (API_BASE_PATH, "/api").
import { API_BASE_PATH } from '../../shared/constants';
import { ApiError } from './apiError';

export { ApiError };
export const API_BASE = API_BASE_PATH;
/** Error code of a 401 behind Cloudflare Access: the app shows "sign in again" (through Access), not its own login. */
export const ACCESS_REQUIRED = 'access_required';

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(API_BASE + path, {
    method: init.method ?? 'GET',
    credentials: 'same-origin',
    // The API never redirects. A redirect means Cloudflare Access wants the person to sign in again (its session ended).
    redirect: 'manual',
    headers: {
      'x-holiday-planner': '1', // CSRF guard, see worker/auth/middleware.ts
      ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (res.type === 'opaqueredirect') throw new ApiError(401, ACCESS_REQUIRED);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, body.error ?? res.statusText);
  }
  return (await res.json()) as T;
}
