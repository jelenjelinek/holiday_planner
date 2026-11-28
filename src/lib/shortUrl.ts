/**
 * A recipe link as people read it: no "https://" or "www.", no tracking query, no trailing slash, and cut in the
 * middle when long ("example.com/recipes/…/goulash"). The full address stays in the link itself.
 */
export function shortUrl(url: string, max = 48): string {
  let u: URL;
  try { u = new URL(url); } catch { return url; }
  const host = u.hostname.replace(/^www\./, '');
  const path = decodeURIComponent(u.pathname).replace(/\/+$/, '');
  const text = host + path;
  if (text.length <= max) return text;
  const parts = path.split('/').filter(Boolean);
  const last = parts.at(-1) ?? '';
  const head = `${host}/${parts[0] ?? ''}`;
  const short = parts.length > 1 ? `${head}/…/${last}` : text;
  return short.length <= max ? short : `${short.slice(0, max - 1)}…`;
}
