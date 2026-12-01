// "Where do you start from?" is free text. These helpers recognise the text (starting places, their other names and
// city districts) and put each person in a pickup group: the nearest starting place. Starting places are the known
// DEPARTURES plus every own-car driver's departure place (withOwnCarStarts), so a car from Olomouc is a pickup place of
// its own. Only text that cannot be placed on the map makes a group of its own (by name), for the organisers to sort
// out. Used by the questionnaire (instant feedback) and the Worker (transport planning).

export interface Place { name: string; lon: number; lat: number }
export interface StartAnswer { homePlace: string | null; homeLon: number | null; homeLat: number | null }
export interface StartGroup { key: string; name: string; lon: number | null; lat: number | null; km: number | null }

/** The known starting places (template place keys, in the order the organisers list them). */
export const DEPARTURES = ['brno', 'jesenik', 'aegeri', 'zrh', 'praha', 'cb'] as const;
/** Key prefix of a starting place that is not a known one: an own car's departure place, or a typed place. */
export const OWN_PLACE = 'place:';
/** An own car's departure place this close to a starting place (km) counts as that place. */
export const SAME_PLACE_KM = 10;

/** Other names people type for the start towns (compared without accents or case). */
const ALIASES: Record<string, string[]> = {
  praha: ['prague', 'prag'],
  cb: ['budejovice', 'budweis', 'ceske budejovice', 'c budejovice', 'cb'],
  zrh: ['zurich', 'zuerich', 'zurich airport', 'kloten', 'zrh'],
  aegeri: ['unteraegeri', 'unterageri', 'aegeri', 'ageri'],
  brno: ['brunn'],
  jesenik: ['freiwaldau'],
};

/** Lowercase, no accents, single spaces, letters and digits only. */
export const normalize = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Ways the text may name a town: whole text, before a dash or comma ("Brno-Líšeň"), without district numbers ("Praha 6"). */
function candidates(text: string): string[] {
  const out = new Set<string>();
  const add = (s: string | undefined) => { const n = normalize(s ?? ''); if (n) out.add(n); };
  add(text);
  add(text.split(',')[0]);
  add(text.split(/\s+-\s+|-/)[0]);
  add(text.split(',')[0]!.replace(/\d+/g, ''));
  add(normalize(text).replace(/\b(okres|district|kreis|mesto|city|centrum|center|stadt|near|u|pobliz|nahe)\b/g, ''));
  return [...out];
}

/** Starting places with their coordinates: the known ones in DEPARTURES order, then own-car places (see withOwnCarStarts). */
export const startHubs = (places: Record<string, Place>): [string, Place][] => [
  ...DEPARTURES.filter((k) => places[k]).map((k): [string, Place] => [k, places[k]!]),
  ...Object.entries(places).filter(([k]) => k.startsWith(OWN_PLACE)),
];

/** The start town the text names, if any. */
export function matchHub(text: string, places: Record<string, Place>): (Place & { key: string }) | null {
  const names = startHubs(places).map(([key, pl]) => ({ key, pl, names: [normalize(pl.name), ...(ALIASES[key] ?? [])] }));
  for (const c of candidates(text)) {
    const hit = names.find((h) => h.names.includes(c));
    if (hit) return { key: hit.key, ...hit.pl };
  }
  return null;
}

/** Suggestions from the start towns for a partly typed text (prefix match on names and other names). */
export function suggestHubs(text: string, places: Record<string, Place>, limit = 4): (Place & { key: string })[] {
  const q = normalize(text);
  if (!q) return [];
  return startHubs(places)
    .filter(([key, pl]) => [normalize(pl.name), ...(ALIASES[key] ?? [])].some((n) => n.startsWith(q) || q.startsWith(n)))
    .slice(0, limit)
    .map(([key, pl]) => ({ key, ...pl }));
}

/** Great-circle distance in km. */
export function km(a: { lon: number; lat: number }, b: { lon: number; lat: number }): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The starting place nearest to a point, with the distance in km. */
function nearestHub(here: { lon: number; lat: number }, places: Record<string, Place>) {
  return startHubs(places).map(([key, pl]) => ({ key, pl, d: km(here, pl) })).sort((x, y) => x.d - y.d)[0] ?? null;
}

/** The town part of a typed place ("Olomouc, Czechia" -> "Olomouc"). */
const townOf = (text: string) => text.split(',')[0]!.trim() || text.trim();

/** One answer about travelling, as far as it decides an own car's departure place. */
export interface OwnCarAnswer extends StartAnswer { going: string | null; travelMode: string | null }

/**
 * Starting places: the known ones plus the departure place of every own car (people going, travelling by own car,
 * with their place on the map). A car's place that names a starting place, or lies within SAME_PLACE_KM of one, is
 * that place; otherwise it is added under the driver's own place text ("place:olomouc" named "Olomouc"), once even
 * when several cars leave from there. Towns with more cars come first, so a car from a village next to Olomouc joins
 * Olomouc rather than the other way round. Only the place name and rounded coordinates are added, never who drives.
 */
export function withOwnCarStarts(places: Record<string, Place>, people: OwnCarAnswer[]): Record<string, Place> {
  const out = { ...places };
  const round = (n: number) => Math.round(n * 100) / 100;
  const cars = people
    .filter((p) => p.going === 'yes' && p.travelMode === 'car' && p.homePlace?.trim() && p.homeLon != null && p.homeLat != null)
    .map((p) => ({ name: townOf(p.homePlace!), lon: round(p.homeLon!), lat: round(p.homeLat!) }));
  const count = new Map<string, number>();
  for (const c of cars) count.set(normalize(c.name), (count.get(normalize(c.name)) ?? 0) + 1);
  // The same answers always give the same places, whatever order they come in.
  cars.sort((a, b) => count.get(normalize(b.name))! - count.get(normalize(a.name))! || a.name.localeCompare(b.name, 'cs') || a.lon - b.lon || a.lat - b.lat);
  for (const car of cars) {
    if (matchHub(car.name, out)) continue;
    const near = nearestHub(car, out);
    if (near && near.d <= SAME_PLACE_KM) continue;
    const key = `${OWN_PLACE}${normalize(car.name)}`;
    if (!out[key]) out[key] = car;
  }
  return out;
}

/** Pickup group for one answer, or null while nothing is filled in. */
export function startGroup(a: StartAnswer, places: Record<string, Place>): StartGroup | null {
  const text = a.homePlace?.trim() ?? '';
  if (!text && a.homeLon == null) return null;
  const hub = matchHub(text, places);
  if (hub && a.homeLon == null) return { key: hub.key, name: hub.name, lon: hub.lon, lat: hub.lat, km: 0 };
  if (a.homeLon != null && a.homeLat != null) {
    const nearest = nearestHub({ lon: a.homeLon, lat: a.homeLat }, places);
    if (nearest) return { key: nearest.key, name: nearest.pl.name, lon: nearest.pl.lon, lat: nearest.pl.lat, km: Math.round(nearest.d) };
  }
  const own = text.split(',')[0]!.trim();
  return { key: `${OWN_PLACE}${normalize(own)}`, name: own, lon: null, lat: null, km: null };
}

/**
 * Where someone actually sets off: the starting place their text names or that lies within SAME_PLACE_KM, else their
 * own place ("Olomouc"). An own car parks here on the seating plan, so a car from Olomouc is not mixed in with the
 * Brno vans.
 */
export function ownStart(a: StartAnswer, places: Record<string, Place>): { key: string; name: string } | null {
  const text = a.homePlace?.trim() ?? '';
  if (!text) return null;
  const hub = matchHub(text, places);
  if (hub) return { key: hub.key, name: hub.name };
  if (a.homeLon != null && a.homeLat != null) {
    const near = nearestHub({ lon: a.homeLon, lat: a.homeLat }, places);
    if (near && near.d <= SAME_PLACE_KM) return { key: near.key, name: near.pl.name };
  }
  const own = townOf(text);
  return { key: `${OWN_PLACE}${normalize(own)}`, name: own };
}

/** People grouped by pickup group, biggest group first. People without an answer are left out. */
export function groupStarts<P extends StartAnswer>(people: P[], places: Record<string, Place>): (StartGroup & { members: P[] })[] {
  const groups = new Map<string, StartGroup & { members: P[] }>();
  for (const p of people) {
    const g = startGroup(p, places);
    if (!g) continue;
    const { km: _km, ...rest } = g;
    const cur = groups.get(g.key) ?? { ...rest, km: null, members: [] };
    cur.members.push(p);
    groups.set(g.key, cur);
  }
  return [...groups.values()].sort((a, b) => b.members.length - a.members.length || a.name.localeCompare(b.name));
}
