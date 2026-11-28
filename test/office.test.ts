import { describe, expect, it } from 'vitest';
import seed from '../seed/trip-template.json';
import { MAPTILER_OFFICE, passesOffice, viaOffice } from '../shared/office';
import { routeFrom, routingStops } from '../shared/routes';
import { km, startGroup, type Place } from '../shared/startPlaces';

const places = seed.places as Record<string, Place>;
/** My stops to Scuol, as My trip builds them: from my travel group, then through the office when near Brno. */
const myStops = (homePlace: string, lon: number, lat: number) => {
  const g = startGroup({ homePlace, homeLon: lon, homeLat: lat }, places)!;
  const direct = routeFrom({ key: g.key, name: g.name, lon: g.lon!, lat: g.lat! }, places);
  return { direct, stops: viaOffice(direct, { lon, lat }) };
};

describe('the drive through the MapTiler office in Brno', () => {
  it('is in Brno, by the geocoded address', () => {
    expect(km(MAPTILER_OFFICE, places.brno!)).toBeLessThan(5);
  });

  it('from Olomouc: the route joins at Brno, so it goes start → office → Scuol instead of the Brno stop', () => {
    const { direct, stops } = myStops('Olomouc', 17.2509, 49.5938);
    expect(passesOffice([{ lon: 17.2509, lat: 49.5938 }, ...direct])).toBe(true);
    expect(direct[0]!.key).toBe('brno');
    expect(stops.map((s) => s.key)).toEqual(['office', ...direct.slice(1).map((s) => s.key)]);
  });

  it('from Brno: through the office too', () => {
    const { stops } = myStops('Brno', 16.61, 49.2);
    expect(stops[0]).toMatchObject({ key: 'office', lon: MAPTILER_OFFICE.lon, lat: MAPTILER_OFFICE.lat });
    expect(stops.at(-1)!.key).toBe('scuol');
  });

  it('from Prague: no detour', () => {
    const { direct, stops } = myStops('Praha', 14.42, 50.08);
    expect(passesOffice([{ lon: 14.42, lat: 50.08 }, ...direct])).toBe(false);
    expect(stops).toBe(direct);
  });

  it('from Jeseník the office is a real stop in the middle of the route (the convoy meets there), not a motorway pass', () => {
    const stops = viaOffice(routeFrom({ key: 'jesenik', ...places.jesenik! }, places));
    expect(routingStops(stops).map((s) => [s.key, !!s.pass])).toEqual([['jesenik', false], ['office', false], ['scuol', false]]);
  });
});
