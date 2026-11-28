// The drive along real roads through the route's stops, from the MapTiler Routing API (car profile). Without a key,
// or if the request fails, callers fall back to straight segments between the stops.
// POST, because only POST takes per-location options: motorway points are passed through (`waypoint: false`, not a
// stop), so the route never leaves the motorway to reach them; `heading` gives the direction of travel there.

import { decodePolyline6 } from '../../shared/polyline';

const KEY = import.meta.env.VITE_MAPTILER_KEY as string | undefined;

export interface RoadRoute { line: [number, number][]; km: number; hours: number }
export interface RoadStop { lon: number; lat: number; pass?: boolean; heading?: number }

export async function roadRoute(stops: RoadStop[], signal?: AbortSignal): Promise<RoadRoute | null> {
  if (!KEY || stops.length < 2) return null;
  const locations = stops.map(({ lon, lat, pass, heading }) => ({ lon, lat, ...(pass ? { waypoint: false } : {}), ...(heading != null ? { heading } : {}) }));
  const r = await fetch(`https://api.maptiler.com/routing/v1/directions?key=${encodeURIComponent(KEY)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile: 'car', locations, response: { additionalData: { detailLevel: 'legs' } } }),
    signal,
  });
  if (!r.ok) return null;
  const json = (await r.json()) as { route?: { legs?: { geometry?: string }[]; summary?: { totalLength?: number; totalTime?: number } } };
  const legs = json.route?.legs ?? [];
  if (!legs.length) return null;
  return {
    line: legs.flatMap((l) => (l.geometry ? decodePolyline6(l.geometry) : [])),
    km: Math.round(json.route?.summary?.totalLength ?? 0),
    hours: (json.route?.summary?.totalTime ?? 0) / 3600,
  };
}
