// "Where do you start from?" is free text. These helpers recognise the text (departure towns, their other names and
// city districts) and put each person in a pickup group: the nearest of the DEPARTURES. Only text that cannot be placed
// on the map makes a group of its own (by name), for the organisers to sort out. Used by the questionnaire (instant
// feedback) and the Worker (transport planning).

export interface Place { name: string; lon: number; lat: number }
export interface StartAnswer { homePlace: string | null; homeLon: number | null; homeLat: number | null }
export interface StartGroup { key: string; name: string; lon: number | null; lat: number | null; km: number | null }

/** The only places the group departs from (template place keys, in the order the organisers list them). */
export const DEPARTURES = ['brno', 'praha', 'zrh', 'jesenik', 'aegeri', 'hk', 'cb'] as const;

/** Other names people type for the start towns (compared without accents or case). */
const ALIASES: Record<string, string[]> = {
  praha: ['prague', 'prag'],
  cb: ['budejovice', 'budweis', 'ceske budejovice', 'c budejovice', 'cb'],
  hk: ['hradec', 'hradec kralove', 'hk'],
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

/** Departure towns with their coordinates, in DEPARTURES order. */
export const startHubs = (places: Record<string, Place>): [string, Place][] =>
  DEPARTURES.filter((k) => places[k]).map((k) => [k, places[k]!]);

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

/** Pickup group for one answer, or null while nothing is filled in. */
export function startGroup(a: StartAnswer, places: Record<string, Place>): StartGroup | null {
  const text = a.homePlace?.trim() ?? '';
  if (!text && a.homeLon == null) return null;
  const hub = matchHub(text, places);
  if (hub && a.homeLon == null) return { key: hub.key, name: hub.name, lon: hub.lon, lat: hub.lat, km: 0 };
  if (a.homeLon != null && a.homeLat != null) {
    const here = { lon: a.homeLon, lat: a.homeLat };
    const nearest = startHubs(places)
      .map(([key, pl]) => ({ key, pl, d: km(here, pl) }))
      .sort((x, y) => x.d - y.d)[0];
    if (nearest) return { key: nearest.key, name: nearest.pl.name, lon: nearest.pl.lon, lat: nearest.pl.lat, km: Math.round(nearest.d) };
  }
  const own = text.split(',')[0]!.trim();
  return { key: `place:${normalize(own)}`, name: own, lon: null, lat: null, km: null };
}

/**
 * Where someone actually sets off: the departure town their text names, else their own place ("Olomouc"). An own car
 * parks here on the seating plan, so a car from Olomouc is not mixed in with the Brno vans.
 */
export function ownStart(a: StartAnswer, places: Record<string, Place>): { key: string; name: string } | null {
  const text = a.homePlace?.trim() ?? '';
  if (!text) return null;
  const hub = matchHub(text, places);
  if (hub) return { key: hub.key, name: hub.name };
  const own = text.split(',')[0]!.trim() || text;
  return { key: `place:${normalize(own)}`, name: own };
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
