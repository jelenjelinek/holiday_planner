import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import template from '../seed/trip-template.json';
import { DEPARTURES, startHubs, type Place } from '../shared/startPlaces';
import { en } from '../src/i18n/en';
import { placeName } from '../src/lib/placeName';

const places = template.places as Record<string, Place>;

describe('place names', async () => {
  const i18n = i18next.createInstance();
  await i18n.init({ resources: { en: { translation: en } }, lng: 'en', interpolation: { escapeValue: false } });
  const name = (key: string, fallback = places[key]?.name ?? key) => placeName(i18n.t, { key, name: fallback });

  it('shows the six starting places with their template names, on every page that uses placeName', () => {
    expect(startHubs(places).map(([key]) => name(key))).toEqual(['Brno', 'Jeseník', 'Unterägeri', 'Zürich', 'Praha', 'České Budějovice']);
    expect(name('place:olomouc', 'Olomouc')).toBe('Olomouc');
  });

  it('has no English spelling of a starting place that could win somewhere else', () => {
    for (const key of DEPARTURES) expect(Object.keys(en.places)).not.toContain(key);
  });

  it('keeps English names for the stops on the way and the office', () => {
    expect(['wien', 'plzen', 'nurnberg', 'munchen', 'office'].map((key) => name(key))).toEqual(['Vienna', 'Pilsen', 'Nuremberg', 'Munich', 'MapTiler office']);
  });
});
