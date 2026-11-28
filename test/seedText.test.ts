import { describe, expect, it } from 'vitest';
import template from '../seed/trip-template.json';
import { cs } from '../src/i18n/cs';
import { en } from '../src/i18n/en';

// Gear names, rented vans and the whole-house clean-up come from the template in English; the app shows them through
// `seed.*` strings (src/lib/seedText.ts) so the Czech UI is Czech too.
describe('seed texts in both languages', () => {
  const gear = Object.fromEntries(template.gear.map((g) => [g.id, g.name]));
  const vans = Object.fromEntries(template.vehicles.map((v) => [v.id, v.name]));
  const dishes = Object.fromEntries(template.meals.filter((m) => m.slot === 'Clean').map((m) => [m.id, m.dish]));

  it('English matches the template, item by item', () => {
    expect(en.seed.gear).toEqual(gear);
    expect(en.seed.vehicles).toEqual(vans);
    expect(en.seed.dish).toEqual(dishes);
  });

  it('Czech has a text for every item', () => {
    for (const group of ['gear', 'vehicles', 'dish'] as const) {
      expect(Object.keys(cs.seed[group]).sort()).toEqual(Object.keys(en.seed[group]).sort());
      for (const text of Object.values(cs.seed[group])) expect(text.trim()).not.toBe('');
    }
  });
});
