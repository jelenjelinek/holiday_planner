// The MapTiler office in Brno: routes that come near Brno lead through it (the convoy meets there, people pick up gear).
import { km } from './startPlaces';
import type { RouteStop } from './routes';

/**
 * The office: name, address and position. The position was geocoded once from the address with the MapTiler
 * Geocoding API ("Tišnovská 1505/137, 614 00 Brno") and is fixed here; nothing is looked up at runtime.
 */
export const MAPTILER_OFFICE = { key: 'office', name: 'MapTiler office', address: 'Tišnovská 137, Brno', lon: 16.62657, lat: 49.21257 } as const;

/** How close (straight line) a route's start or stops must come to the office for the detour. */
export const OFFICE_DETOUR_KM = 30;

/**
 * Whether a drive passes near the office: its start (my place) or one of its stops is within OFFICE_DETOUR_KM. Routes
 * from Brno, or joining the convoy at Brno (Olomouc, Jeseník, Vyškov…), do; routes via Prague or Vienna alone do not.
 */
export const passesOffice = (points: { lon: number; lat: number }[]) => points.some((p) => km(p, MAPTILER_OFFICE) <= OFFICE_DETOUR_KM);

/**
 * The stops with the office: it takes the place of the Brno stop (where the Brno group meets), or follows the start
 * when the route has no Brno stop. Unchanged when the drive does not come near the office.
 */
export function viaOffice(stops: RouteStop[], start?: { lon: number; lat: number }): RouteStop[] {
  if (!stops.length || !passesOffice(start ? [start, ...stops] : stops)) return stops;
  const office: RouteStop = { ...MAPTILER_OFFICE };
  const brno = stops.findIndex((s) => s.key === 'brno');
  if (brno >= 0) return stops.map((s, i) => (i === brno ? office : s));
  return [stops[0]!, office, ...stops.slice(1)];
}
