// The drive along real roads through the route's stops, from the MapTiler Routing API (car profile). Without a key,
// or if the request fails, callers fall back to straight segments between the stops.

import { decodePolyline6 } from '../../shared/polyline';

const KEY = import.meta.env.VITE_MAPTILER_KEY as string | undefined;

export interface RoadRoute { line: [number, number][]; km: number; hours: number }

export async function roadRoute(stops: [number, number][], signal?: AbortSignal): Promise<RoadRoute | null> {
  if (!KEY || stops.length < 2) return null;
  const q = new URLSearchParams({ key: KEY, profile: 'car', 'response.additionalData.detailLevel': 'legs' });
  for (const [lon, lat] of stops) q.append('location', `${lon},${lat}`);
  const r = await fetch(`https://api.maptiler.com/routing/v1/directions?${q}`, { signal });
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
