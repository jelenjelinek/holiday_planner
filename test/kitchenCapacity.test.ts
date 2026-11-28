import { env } from 'cloudflare:workers';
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

describe('a manager changes a meal\'s kitchen places', () => {
  const places = (body: unknown, as = M, meal = 'mon-l') => call(`/manager/meals/${meal}/places`, { as, method: 'PATCH', body });
  const slot = async (as: string) => ((await call('/kitchen', { as })).json.slots as { id: string; needCook: number; needClean: number }[]).find((s) => s.id === 'mon-l')!;
  const WHO = 'places.helper@maptiler.com';

  it('only managers, with valid whole numbers, never on the whole-house clean-up', async () => {
    expect((await places({ helpers: 4 }, 'places.attendee@maptiler.com')).status).toBe(403);
    for (const body of [{}, { helpers: -1 }, { cleaners: 2.5 }, { helpers: 31 }, { helpers: 2, chefs: 2 }, { helpers: '3' }]) {
      expect(await places(body)).toMatchObject({ status: 400, json: { error: 'places_invalid' } });
    }
    expect((await places({ cleaners: 12 }, M, 'wed-c')).status).toBe(404);
  });

  it('the attendees\' shift picker follows the new places; fewer than taken is refused', async () => {
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: WHO, method: 'PATCH', body: { going: 'yes', arrive: 'Sat' } });

    expect(await places({ helpers: 0, cleaners: 0 })).toMatchObject({ status: 200, json: { id: 'mon-l', helpers: 0, cleaners: 0 } });
    expect(await slot(WHO)).toMatchObject({ needCook: 1, needClean: 0 });
    expect(await call('/me/shifts', { as: WHO, method: 'PUT', body: { shifts: [{ mealId: 'mon-l', role: 'cook' }] } })).toMatchObject({ status: 409 });

    expect((await places({ helpers: 1, cleaners: 1 })).status).toBe(200);
    expect(await slot(WHO)).toMatchObject({ needCook: 2, needClean: 1 });
    expect((await call('/me/shifts', { as: WHO, method: 'PUT', body: { shifts: [{ mealId: 'mon-l', role: 'cook' }, { mealId: 'tue-d', role: 'clean' }] } })).status).toBe(200);

    // One helper place is taken now: it cannot go back to none, and nothing changes.
    expect(await places({ helpers: 0 })).toMatchObject({ status: 409, json: { error: 'places_below_taken' } });
    expect(await places({ helpers: 0, cleaners: 5 })).toMatchObject({ status: 409, json: { error: 'places_below_taken' } });
    expect(await slot(WHO)).toMatchObject({ needCook: 2, needClean: 1 });
    // Cleaning places are free, so they may go to zero; the helper place stays.
    expect((await places({ helpers: 1, cleaners: 0 })).status).toBe(200);

    const log = await env.DB.prepare("SELECT actor, entity_id AS meal FROM audit_log WHERE action = 'meal.places' ORDER BY id DESC LIMIT 1").first();
    expect(log).toEqual({ actor: M, meal: 'mon-l' });
  });
});
