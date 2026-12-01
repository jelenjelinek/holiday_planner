import { describe, expect, it } from 'vitest';
import template from '../seed/trip-template.json';
import { en } from '../src/i18n/en';

// Gear names, rented vans and the whole-house clean-up come from the template in English; the app shows them through
// `seed.*` strings (src/lib/seedText.ts).
describe('seed texts', () => {
  const gear = Object.fromEntries(template.gear.map((g) => [g.id, g.name]));
  const vans = Object.fromEntries(template.vehicles.map((v) => [v.id, v.name]));
  const dishes = Object.fromEntries(template.meals.filter((m) => m.slot === 'Clean').map((m) => [m.id, m.dish]));

  it('English matches the template, item by item', () => {
    expect(en.seed.gear).toEqual(gear);
    expect(en.seed.vehicles).toEqual(vans);
    expect(en.seed.dish).toEqual(dishes);
  });
});
