// The routes the group drives to Scuol, as main stops (drawn as a straight-segment path, not turn-by-turn).
// Brno and the south-east go via Vienna, Linz, Salzburg and Innsbruck; Prague via Plzeň and Nuremberg; Switzerland
// via Chur. A start town joins its route at the nearest stop (Olomouc at Brno, Bratislava at Vienna, Budějovice at Linz).
import { km, startGroup, startHubs, type Place, type StartAnswer } from './startPlaces';

/** Stops that are not start towns or template places. */
export const ROUTE_PLACES: Record<string, Place> = { nurnberg: { name: 'Nürnberg', lon: 11.08, lat: 49.45 } };

export const ROUTES = {
  brno: ['brno', 'wien', 'linz', 'salzburg', 'innsbruck', 'landeck', 'scuol'],
  praha: ['praha', 'plzen', 'nurnberg', 'munchen', 'innsbruck', 'landeck', 'scuol'],
  swiss: ['zrh', 'chur', 'scuol'],
} as const;
/**
 * Towns the convoy only passes are not sent to the router as their city centre (that would mean a detour into town).
 * Most need nothing: the fastest road passes them on the motorway anyway. Where a passed town decides the way, the
 * route passes through a point on the motorway instead (not a stop, so the router never leaves the motorway to reach
 * it). The heading is the direction of travel there; the route is the same without it, it only guards against the
 * point snapping to the opposite carriageway.
 * Nuremberg: Prague drivers take the A6 to the Nürnberg-Ost interchange and the A9 south (without it the router
 * prefers the A93 via Regensburg). The point is on the A9 southbound near Allersberg, between exits.
 * Plzeň: a pickup town on the Prague route, met on the D5 just before the town instead of in its centre (the convoy
 * does not drive into Plzeň and back out). People starting in Plzeň still start from Plzeň itself.
 */
export const MOTORWAY_VIA: Record<string, { lon: number; lat: number; heading: number }> = {
  nurnberg: { lon: 11.21639, lat: 49.24858, heading: 171 },
  plzen: { lon: 13.47531, lat: 49.72655, heading: 246 },
};

/** A point to route through: a stop, or (`pass`) a motorway point driven through without stopping. */
export interface RoutingStop { key: string; lon: number; lat: number; pass?: true; heading?: number }

/**
 * Where to route on real roads: the start, the pickup towns on the way (where people get on), motorway points for
 * passed towns that set the direction (or where a pickup is met on the motorway), and the destination. Every other
 * town is just passed.
 */
export function routingStops(stops: RouteStop[], places: Record<string, Place>): RoutingStop[] {
  const pickups = new Set(startHubs(places).map(([k]) => k));
  return stops.flatMap((s, i) => {
    if (i === 0 || i === stops.length - 1) return [{ key: s.key, lon: s.lon, lat: s.lat }];
    const via = MOTORWAY_VIA[s.key];
    if (via) return [{ key: s.key, lon: via.lon, lat: via.lat, pass: true, heading: via.heading }];
    return pickups.has(s.key) ? [{ key: s.key, lon: s.lon, lat: s.lat }] : [];
  });
}

const ROUTE_OF: Record<string, keyof typeof ROUTES> = { praha: 'praha', plzen: 'praha', hk: 'praha', zrh: 'swiss', aegeri: 'swiss' };

export interface RouteStop extends Place { key: string }

/** Stops from a start point (my start town or place) to Scuol. */
export function routeFrom(start: { key: string; name?: string; lon: number; lat: number }, places: Record<string, Place>): RouteStop[] {
  const all = { ...places, ...ROUTE_PLACES };
  const stops = (k: keyof typeof ROUTES): RouteStop[] => ROUTES[k].map((key) => ({ key: key as string, ...all[key]! })).filter((s) => s.name);
  const nearest = (list: RouteStop[]) => list.slice(0, -1).reduce((best, s) => (km(start, s) < km(start, best) ? s : best));
  let name = ROUTE_OF[start.key];
  if (!name) {
    // Not a known start town: take the route with the closest stop.
    name = (Object.keys(ROUTES) as (keyof typeof ROUTES)[])
      .map((k) => ({ k, d: km(start, nearest(stops(k))) }))
      .sort((a, b) => a.d - b.d)[0]!.k;
  }
  const list = stops(name);
  const join = nearest(list);
  const rest = list.slice(list.indexOf(join));
  return join.key === start.key ? rest : [{ key: start.key, name: start.name ?? all[start.key]?.name ?? '', lon: start.lon, lat: start.lat }, ...rest];
}

/**
 * Travel group: the route stop where I join the convoy. Everyone joining at the same stop travels together, so people
 * from Kuřim, Olomouc or Jihlava are in the Brno group and people from Bratislava in the Vienna group.
 */
export function travelGroupOf(a: StartAnswer, places: Record<string, Place>): { key: string; name: string } | null {
  const g = startGroup(a, places);
  if (!g) return null;
  if (g.lon == null || g.lat == null) return { key: g.key, name: g.name };
  const stops = routeFrom({ key: g.key, name: g.name, lon: g.lon, lat: g.lat }, places);
  const onRoute = Object.values(ROUTES).some((r) => (r as readonly string[]).includes(g.key));
  const join = onRoute ? stops[0]! : stops[1] ?? stops[0]!;
  return { key: join.key, name: join.name };
}

/** People going per travel group, with how many start from each town in it. */
export function travelGroups<P extends StartAnswer>(people: P[], places: Record<string, Place>) {
  const groups = new Map<string, { key: string; name: string; count: number; towns: Map<string, number> }>();
  for (const p of people) {
    const tg = travelGroupOf(p, places);
    if (!tg) continue;
    const town = startGroup(p, places)!.name;
    const cur = groups.get(tg.key) ?? { ...tg, count: 0, towns: new Map<string, number>() };
    cur.count += 1;
    cur.towns.set(town, (cur.towns.get(town) ?? 0) + 1);
    groups.set(tg.key, cur);
  }
  return [...groups.values()].map((g) => ({ ...g, towns: [...g.towns].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count) }));
}

