import { describe, expect, it } from 'vitest';
import { routeFrom, routingStops, travelGroupOf, travelGroups } from '../shared/routes';
import { groupStarts, matchHub, startGroup, suggestHubs } from '../shared/startPlaces';
import template from '../seed/trip-template.json';

const places = template.places as Record<string, { name: string; lon: number; lat: number }>;
const at = (homePlace: string | null, homeLon: number | null = null, homeLat: number | null = null) => ({ homePlace, homeLon, homeLat });

describe('recognising the start place', () => {
  it('finds start towns in free text: districts, other names, no accents', () => {
    expect(matchHub('Brno-Líšeň', places)?.key).toBe('brno');
    expect(matchHub('Praha 6', places)?.key).toBe('praha');
    expect(matchHub('prague', places)?.key).toBe('praha');
    expect(matchHub('Vienna', places)?.key).toBe('wien');
    expect(matchHub('plzen', places)?.key).toBe('plzen');
    expect(matchHub('Hradec Kralove, Czechia', places)?.key).toBe('hk');
    expect(matchHub('Kolín', places)).toBeNull();
  });
  it('never offers transit points or the destination as a start town', () => {
    expect(matchHub('Scuol', places)).toBeNull();
    expect(matchHub('München', places)).toBeNull();
  });
  it('suggests start towns for a partly typed name', () => {
    expect(suggestHubs('ol', places).map((h) => h.key)).toContain('olomouc');
    expect(suggestHubs('', places)).toEqual([]);
  });
});

describe('pickup groups', () => {
  it('joins the nearest start town within 40 km', () => {
    expect(startGroup(at('Kuřim', 16.53, 49.3), places)).toMatchObject({ key: 'brno', name: 'Brno' });
    expect(startGroup(at('Brno'), places)).toMatchObject({ key: 'brno', km: 0 });
  });
  it('keeps far places as their own group, and unplaced text grouped by name', () => {
    expect(startGroup(at('Kolín, Czechia', 15.2, 50.03), places)).toMatchObject({ key: 'place:kolin', name: 'Kolín' });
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
    expect(stopsFrom('olomouc').slice(0, 2)).toEqual(['olomouc', 'brno']);
    expect(stopsFrom('ba').slice(0, 2)).toEqual(['ba', 'wien']);
    expect(stopsFrom('cb').slice(0, 2)).toEqual(['cb', 'linz']);
    expect(stopsFrom('zrh')).toEqual(['zrh', 'chur', 'scuol']);
  });
});

describe('travel groups', () => {
  it('puts everyone who joins the convoy at the same stop together, with their towns', () => {
    const groups = travelGroups([at('Brno'), at('Kuřim', 16.53, 49.3), at('Olomouc'), at('Bratislava'), at('Praha 6'), at('Hradec Králové')], places);
    const brno = groups.find((g) => g.key === 'brno')!;
    expect(brno.count).toBe(3);
    expect(brno.towns).toEqual([{ name: 'Brno', count: 2 }, { name: 'Olomouc', count: 1 }]);
    expect(groups.find((g) => g.key === 'wien')?.count).toBe(1);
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
    // From Olomouc the convoy is met on the D52 by Brno, not in the city.
    const olomouc = routingStops(routeFrom({ key: 'olomouc', ...places.olomouc! }, places));
    expect(olomouc.map((s) => s.key)).toEqual(['olomouc', 'brno', 'scuol']);
    expect(olomouc[1]).toMatchObject({ lon: 16.60452, lat: 49.11729, pass: true, heading: 180 });
    // From Hradec Králové, Prague is passed on the ring.
    expect(routingStops(routeFrom({ key: 'hk', ...places.hk! }, places)).map((s) => s.key)).toEqual(['hk', 'plzen', 'nurnberg', 'scuol']);
    // An airport is a meeting place, not a town: kept as a stop.
    expect(routingStops(routeFrom({ key: 'aegeri', ...places.aegeri! }, places)).map((s) => [s.key, !!s.pass])).toEqual([['aegeri', false], ['zrh', false], ['scuol', false]]);
  });
  it('never routes to a town centre in the middle of any route', () => {
    for (const [key, p] of Object.entries(places)) {
      if (key === 'scuol') continue;
      const mid = routingStops(routeFrom({ key, ...p }, places)).slice(1, -1);
      for (const s of mid) expect(s.pass || s.key === 'zrh', `${key} → ${s.key}`).toBe(true);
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
