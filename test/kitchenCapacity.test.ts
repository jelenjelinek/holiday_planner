import { describe, expect, it } from 'vitest';
import template from '../seed/trip-template.json';
import { arrivalIndex, dayIndex, isEverybodyMeal } from '../shared/constants';
import { call } from './helpers';

const M = 'manager@maptiler.com';

describe('kitchen places in the trip template', () => {
  const beds = template.rooms.reduce((n, r) => n + r.beds + r.extraBeds, 0);
  // Cooking places include the chef's; the whole-house clean-up is everybody's and is not booked.
  const placesFor = (arrive: string) => {
    const meals = template.meals.filter((m) => !isEverybodyMeal(m) && dayIndex(m.day) >= arrivalIndex(arrive));
    return { cooking: meals.reduce((n, m) => n + m.needCook, 0), cleaning: meals.reduce((n, m) => n + m.needClean, 0) };
  };

  it.each(['Sat', 'Sun'])('let everyone who can get a bed finish the kitchen step (arriving %s)', (arrive) => {
    const p = placesFor(arrive);
    expect(p.cooking).toBeGreaterThanOrEqual(beds);
    expect(p.cleaning).toBeGreaterThanOrEqual(beds);
  });

  it('have one chef per cooked meal and helpers beyond that', () => {
    for (const m of template.meals.filter((x) => !isEverybodyMeal(x))) expect(m.needCook).toBeGreaterThanOrEqual(1);
  });
});

describe('the kitchen places are view only', () => {
  it('there is no route to change them; they come from the trip template', async () => {
    expect((await call('/manager/meals/mon-l/places', { as: M, method: 'PATCH', body: { helpers: 4 } })).status).toBe(404);
  });
});
