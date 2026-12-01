import { describe, expect, it } from 'vitest';
import { routeFrom, routingStops, travelGroupOf, travelGroups } from '../shared/routes';
import { groupStarts, matchHub, ownStart, startGroup, startHubs, suggestHubs, withOwnCarStarts } from '../shared/startPlaces';
import template from '../seed/trip-template.json';

const places = template.places as Record<string, { name: string; lon: number; lat: number }>;
const at = (homePlace: string | null, homeLon: number | null = null, homeLat: number | null = null) => ({ homePlace, homeLon, homeLat });

describe('recognising the start place', () => {
  it('finds start towns in free text: districts, other names, no accents', () => {
    expect(matchHub('Brno-Líšeň', places)?.key).toBe('brno');
    expect(matchHub('Praha 6', places)?.key).toBe('praha');
    expect(matchHub('prague', places)?.key).toBe('praha');
    expect(matchHub('Ceske Budejovice', places)?.key).toBe('cb');
    expect(matchHub('jesenik', places)?.key).toBe('jesenik');
    expect(matchHub('Unterageri', places)?.key).toBe('aegeri');
    expect(matchHub('Zurich', places)?.key).toBe('zrh');
    expect(matchHub('Zürich Airport', places)?.key).toBe('zrh');
    expect(matchHub('Kolín', places)).toBeNull();
  });
  it('knows six starting places, never a stop on the way or the destination', () => {
    expect(startHubs(places).map(([k]) => k)).toEqual(['brno', 'jesenik', 'aegeri', 'zrh', 'praha', 'cb']);
    expect(places.zrh).toMatchObject({ name: 'Zürich' });
    for (const town of ['Scuol', 'München', 'Vienna', 'Plzeň', 'Linz', 'Chur', 'Hradec Králové']) expect(matchHub(town, places), town).toBeNull();
  });
  it('suggests departure towns for a partly typed name', () => {
    expect(suggestHubs('je', places).map((h) => h.key)).toEqual(['jesenik']);
    expect(suggestHubs('pl', places)).toEqual([]);
    expect(suggestHubs('', places)).toEqual([]);
  });
});

describe('pickup groups', () => {
  it('joins the nearest departure town, however far', () => {
    expect(startGroup(at('Kuřim', 16.53, 49.3), places)).toMatchObject({ key: 'brno', name: 'Brno' });
    expect(startGroup(at('Brno'), places)).toMatchObject({ key: 'brno', km: 0 });
    expect(startGroup(at('Olomouc', 17.25, 49.59), places)).toMatchObject({ key: 'brno', km: 63 });
    expect(startGroup(at('Šumperk', 16.97, 49.97), places)).toMatchObject({ key: 'jesenik' });
    expect(startGroup(at('Plzeň', 13.38, 49.75), places)).toMatchObject({ key: 'praha' });
    expect(startGroup(at('Kolín, Czechia', 15.2, 50.03), places)).toMatchObject({ key: 'praha' });
    expect(startGroup(at('Wien', 16.37, 48.21), places)).toMatchObject({ key: 'brno' });
    // Answers that named a former starting place still find the nearest one.
    expect(startGroup(at('Hradec Králové', 15.83, 50.21), places)).toMatchObject({ key: 'jesenik' });
    expect(startGroup(at('Hradec Králové'), places)).toMatchObject({ key: 'place:hradec kralove', name: 'Hradec Králové' });
    expect(startGroup(at('Zug', 8.52, 47.17), places)).toMatchObject({ key: 'aegeri' });
  });
  it('knows where someone actually sets off (own cars park there)', () => {
    expect(ownStart(at('Brno-Líšeň', 16.68, 49.21), places)).toEqual({ key: 'brno', name: 'Brno' });
    expect(ownStart(at('Olomouc, Czechia', 17.25, 49.59), places)).toEqual({ key: 'place:olomouc', name: 'Olomouc' });
    expect(ownStart(at(null), places)).toBeNull();
  });
  it('groups text that is not on the map by name', () => {
    expect(startGroup(at('Nowhere Town'), places)).toMatchObject({ key: 'place:nowhere town', lon: null });
    expect(startGroup(at(null), places)).toBeNull();
  });
  it('groups people, biggest group first', () => {
    const groups = groupStarts([at('Brno'), at('Kuřim', 16.53, 49.3), at('Praha 6'), at(null)], places);
    expect(groups.map((g) => [g.key, g.members.length])).toEqual([['brno', 2], ['praha', 1]]);
  });
});

describe('routes to Scuol', () => {
  const stopsFrom = (key: string) => routeFrom({ key, ...places[key]! }, places).map((s) => s.key);
  it('drives from Brno via Vienna, Linz, Salzburg and Innsbruck', () => {
    expect(stopsFrom('brno')).toEqual(['brno', 'wien', 'linz', 'salzburg', 'innsbruck', 'landeck', 'scuol']);
  });
  it('drives from Prague via Nuremberg', () => {
    expect(stopsFrom('praha')).toEqual(['praha', 'plzen', 'nurnberg', 'munchen', 'innsbruck', 'landeck', 'scuol']);
  });
  it('joins at the nearest stop', () => {
    expect(stopsFrom('jesenik').slice(0, 2)).toEqual(['jesenik', 'brno']);
    expect(stopsFrom('cb').slice(0, 2)).toEqual(['cb', 'linz']);
    expect(stopsFrom('zrh')).toEqual(['zrh', 'chur', 'scuol']);
  });
});

describe('travel groups', () => {
  it('puts everyone who joins the convoy at the same stop together, with their towns', () => {
    const groups = travelGroups([at('Brno'), at('Kuřim', 16.53, 49.3), at('Jeseník'), at('České Budějovice'), at('Praha 6'), at('Kolín', 15.2, 50.03)], places);
    const brno = groups.find((g) => g.key === 'brno')!;
    expect(brno.count).toBe(3);
    expect(brno.towns).toEqual([{ name: 'Brno', count: 2 }, { name: 'Jeseník', count: 1 }]);
    expect(groups.find((g) => g.key === 'linz')?.count).toBe(1);
    expect(groups.find((g) => g.key === 'praha')?.count).toBe(2);
  });
  it('has no group without a start place', () => {
    expect(travelGroupOf(at(null), places)).toBeNull();
  });
});

describe('routing through pickups only', () => {
  it('passes towns on the motorway instead of driving into their centres', () => {
    // From Brno nothing in between is needed: the fastest road passes Vienna on the S1.
    expect(routingStops(routeFrom({ key: 'brno', ...places.brno! }, places)).map((s) => s.key)).toEqual(['brno', 'scuol']);
    // From Jeseník the convoy is met on the D52 by Brno, not in the city.
    const jesenik = routingStops(routeFrom({ key: 'jesenik', ...places.jesenik! }, places));
    expect(jesenik.map((s) => s.key)).toEqual(['jesenik', 'brno', 'scuol']);
    expect(jesenik[1]).toMatchObject({ lon: 16.60452, lat: 49.11729, pass: true, heading: 180 });
    // From Kolín, Prague is passed on the ring.
    expect(routingStops(routeFrom({ key: 'place:kolin', name: 'Kolín', lon: 15.2, lat: 50.03 }, places)).map((s) => s.key)).toEqual(['place:kolin', 'plzen', 'nurnberg', 'scuol']);
    // Zürich is a city now (no longer the airport): from Unterägeri the route passes it.
    expect(routingStops(routeFrom({ key: 'aegeri', ...places.aegeri! }, places)).map((s) => s.key)).toEqual(['aegeri', 'scuol']);
  });
  it('never routes to a town centre in the middle of any route', () => {
    for (const [key, p] of Object.entries(places)) {
      if (key === 'scuol') continue;
      const mid = routingStops(routeFrom({ key, ...p }, places)).slice(1, -1);
      for (const s of mid) expect(s.pass, `${key} → ${s.key}`).toBe(true);
    }
  });
  it('keeps the Prague drivers on the A9 past Nuremberg (a motorway point passed through, not the centre)', () => {
    const prague = routingStops(routeFrom({ key: 'praha', ...places.praha! }, places));
    expect(prague.map((s) => s.key)).toEqual(['praha', 'plzen', 'nurnberg', 'scuol']);
    expect(prague[2]).toMatchObject({ lon: 11.21639, lat: 49.24858, pass: true, heading: 171 });
    // Plzeň (where people get on) is met on the D5, not in its centre; Nuremberg is passed on the A9.
    expect(prague.filter((s) => s.pass).map((s) => s.key)).toEqual(['plzen', 'nurnberg']);
    expect(prague[1]).toMatchObject({ key: 'plzen', lon: 13.47531, lat: 49.72655, pass: true });
    // Someone starting in Plzeň starts from Plzeň itself.
    const fromPlzen = routingStops(routeFrom({ key: 'plzen', ...places.plzen! }, places));
    expect(fromPlzen[0]).toMatchObject({ key: 'plzen', lon: places.plzen!.lon, lat: places.plzen!.lat });
    expect(fromPlzen[0]!.pass).toBeUndefined();
  });
});

describe('own cars\' departure places', () => {
  const car = (homePlace: string, homeLon: number | null, homeLat: number | null, more: Partial<{ going: string; travelMode: string }> = {}) =>
    ({ going: 'yes', travelMode: 'car', homePlace, homeLon, homeLat, ...more });
  const added = (people: ReturnType<typeof car>[]) => Object.entries(withOwnCarStarts(places, people)).filter(([k]) => !(k in places));

  it('adds a car\'s place under the driver\'s own place text, with rounded coordinates', () => {
    expect(added([car('Olomouc, Czechia', 17.2512, 49.5938)])).toEqual([['place:olomouc', { name: 'Olomouc', lon: 17.25, lat: 49.59 }]]);
  });
  it('merges a car\'s place with a starting place of the same name or within 10 km', () => {
    expect(added([car('Brno-Líšeň', 16.68, 49.21), car('Praha 6', 14.35, 50.1), car('Modřice', 16.61, 49.13), car('Zürich Airport', 8.56, 47.45)])).toEqual([]);
    // Over 10 km from Brno: a place of its own.
    expect(added([car('Kuřim', 16.53, 49.3)]).map(([k]) => k)).toEqual(['place:kurim']);
  });
  it('keeps one place for several cars from the same town or close by, whatever the order', () => {
    const a = car('Olomouc', 17.25, 49.59), b = car('Olomouc, Czechia', 17.26, 49.6), c = car('Holice', 17.3, 49.58);
    expect(added([a, b, c]).map(([k]) => k)).toEqual(['place:olomouc']);
    expect(added([c, b, a])).toEqual(added([a, b, c]));
  });
  it('counts only people going by own car with their place on the map', () => {
    expect(added([car('Olomouc', 17.25, 49.59, { travelMode: 'ride' }), car('Olomouc', 17.25, 49.59, { going: 'no' }), car('Olomouc', null, null)])).toEqual([]);
  });
  it('makes the place a starting place: suggested, matched and a pickup group for people nearby', () => {
    const all = withOwnCarStarts(places, [car('Olomouc', 17.25, 49.59)]);
    expect(suggestHubs('olo', all).map((h) => h.key)).toEqual(['place:olomouc']);
    expect(matchHub('Olomouc', all)?.key).toBe('place:olomouc');
    expect(startGroup(at('Prostějov', 17.11, 49.47), all)).toMatchObject({ key: 'place:olomouc', name: 'Olomouc' });
    expect(ownStart(at('Holice', 17.3, 49.58), all)).toEqual({ key: 'place:olomouc', name: 'Olomouc' });
    // People elsewhere keep their starting place; the known ones come first.
    expect(startGroup(at('Kuřim', 16.53, 49.3), all)).toMatchObject({ key: 'brno' });
    expect(startHubs(all).map(([k]) => k)).toEqual(['brno', 'jesenik', 'aegeri', 'zrh', 'praha', 'cb', 'place:olomouc']);
  });
  it('drives from a car\'s place along the nearest route', () => {
    const all = withOwnCarStarts(places, [car('Olomouc', 17.25, 49.59)]);
    expect(routeFrom({ key: 'place:olomouc', ...all['place:olomouc']! }, all).map((s) => s.key).slice(0, 2)).toEqual(['place:olomouc', 'brno']);
  });
});
