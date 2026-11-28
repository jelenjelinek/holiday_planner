import { APP_ROOT } from '../../shared/constants';

const PROBE_ORIGIN = 'https://app.invalid';

/**
 * Where to send the browser after sign-in: only a path inside the app on our own origin, else the app's root.
 * The value is parsed the way a browser would read a Location header, so "//evil.example", "/\evil.example" or
 * paths with tabs and newlines cannot turn into a redirect to another host.
 */
export function safeReturnPath(to: string | null | undefined): string {
  if (!to || !to.startsWith('/') || to.startsWith('//')) return APP_ROOT;
  let url: URL;
  try {
    url = new URL(to, PROBE_ORIGIN);
  } catch {
    return APP_ROOT;
  }
  if (url.origin !== PROBE_ORIGIN || !url.pathname.startsWith(APP_ROOT) || url.pathname.startsWith('//')) return APP_ROOT;
  return url.pathname + url.search + url.hash;
}
