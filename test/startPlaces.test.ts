import { describe, expect, it } from 'vitest';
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
