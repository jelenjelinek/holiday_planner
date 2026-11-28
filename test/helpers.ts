import { exports } from 'cloudflare:workers';
import { API_BASE_PATH } from '../shared/constants';

export const BASE = `http://localhost${API_BASE_PATH}`;

/** Calls the Worker as a signed-in dev user (AUTH_MODE=dev in vitest.config.ts). */
export async function call(path: string, opts: { as?: string; method?: string; body?: unknown; csrf?: boolean; host?: string } = {}) {
  const headers: Record<string, string> = {};
  if (opts.as) headers.cookie = `hp_dev_email=${opts.as}`;
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  if (opts.csrf !== false) headers['x-holiday-planner'] = '1';
  const url = (opts.host ? `http://${opts.host}${API_BASE_PATH}` : BASE) + path;
  const res = await exports.default.fetch(new Request(url, {
    method: opts.method ?? 'GET', headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  }));
  const text = await res.text();
  let json: unknown = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json: json as any };
}
