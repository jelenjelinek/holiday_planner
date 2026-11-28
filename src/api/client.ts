// Tiny fetch wrapper for the Worker API at /holiday/api.
export const API_BASE = `${import.meta.env.BASE_URL}api`;

/** API failure. `code` is the server's error code (e.g. "registration_closed"), translated via `errors.*` in src/i18n. */
export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(API_BASE + path, {
    method: init.method ?? 'GET',
    credentials: 'same-origin',
    headers: {
      'x-holiday-planner': '1', // CSRF guard, see worker/auth/middleware.ts
      ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, body.error ?? res.statusText);
  }
  return (await res.json()) as T;
}
