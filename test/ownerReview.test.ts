// The owner's review of main (job 12): one recipe instead of menu + recipe, the chefs' input on Shopping, the shift
// count on Attendees, and the registration date slider. Made-up people only.
import { describe, expect, it } from 'vitest';
import { recipeOf, recipeTitle } from '../shared/schema';
import { calendarDay, DAY_MS, dayPct, dragTo, sliderSpan } from '../src/lib/registration';
import { buildAttendees } from '../worker/services/attendees';
import { call } from './helpers';

const M = 'manager@maptiler.com';
const CHEF = 'golf.example@maptiler.com';
const open = () => call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
const slot = async (mealId: string) => ((await call('/manager/kitchen', { as: M })).json.slots as { id: string }[]).find((s) => s.id === mealId) as Record<string, any>;

describe('the recipe is the menu', () => {
  it('reads its name from the meal\'s menu, and titles itself by name, link site or first line', () => {
    expect(recipeOf({ recipeUrl: 'https://example.com/r', menu: 'Goulash' })).toEqual({ kind: 'link', url: 'https://example.com/r', name: 'Goulash' });
    expect(recipeOf({ recipeText: 'Boil.\nServe.', recipeServings: 4, menu: '' })).toEqual({ kind: 'text', text: 'Boil.\nServe.', servings: 4 });
    expect(recipeTitle({ recipeUrl: 'https://cook.example.com/r', menu: 'Goulash' })).toBe('Goulash');
    expect(recipeTitle({ recipeUrl: 'https://cook.example.com/r' })).toBe('cook.example.com');
    expect(recipeTitle({ recipeText: 'Boil.\nServe.', recipeServings: 4 })).toBe('Boil.');
    expect(recipeTitle({ menu: 'Older menu only' })).toBe('Older menu only');
    expect(recipeTitle({})).toBe('');
  });

  it('a chef saves the recipe with its name; without a name it keeps the one there; removing clears both', async () => {
    await open();
    await call('/me/participant', { as: CHEF, method: 'PATCH', body: { going: 'yes', arrive: 'Sat' } });
    await call('/me/shifts', { as: CHEF, method: 'PUT', body: { shifts: [{ mealId: 'mon-d', role: 'chef' }, { mealId: 'tue-d', role: 'clean' }] } });
    const put = (body: unknown, as = CHEF) => call('/meals/mon-d/recipe', { as, method: 'PUT', body });
    expect((await put({ kind: 'link', url: 'https://example.com/goulash', name: 'Goulash' })).status).toBe(200);
    expect(await slot('mon-d')).toMatchObject({ menu: 'Goulash', recipeUrl: 'https://example.com/goulash', menuChangedBy: expect.any(String) });
    expect((await put({ kind: 'text', text: 'Brown the onions.', servings: 30 })).status).toBe(200);
    expect(recipeOf(await slot('mon-d'))).toEqual({ kind: 'text', text: 'Brown the onions.', servings: 30, name: 'Goulash' });
    expect((await put({ kind: 'link', url: 'https://example.com/goulash', name: 'x'.repeat(201) })).json.error).toBe('recipe_invalid');
    expect((await put(null)).status).toBe(200);
    expect(await slot('mon-d')).toMatchObject({ menu: '', recipeUrl: null, recipeText: null });
  });
});

describe('the chefs\' input on the Shopping page', () => {
  it('lists every cooked meal in date order with its chef, recipe and expected head count; managers only', async () => {
    await open();
    await call('/me/participant', { as: CHEF, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', nickname: 'Golfi' } });
    await call('/me/shifts', { as: CHEF, method: 'PUT', body: { shifts: [{ mealId: 'tue-b', role: 'chef' }, { mealId: 'tue-d', role: 'clean' }] } });
    await call('/meals/tue-b/recipe', { as: CHEF, method: 'PUT', body: { kind: 'text', text: 'Scrambled eggs.', servings: 40, name: 'Eggs' } });
    await call('/me/participant', { as: 'hotel.example@maptiler.com', method: 'PATCH', body: { going: 'yes', arrive: 'Sun', depart: 'Wed' } });
    expect((await call('/manager/shopping/chefs', { as: CHEF })).status).toBe(403);
    const rows = (await call('/manager/shopping/chefs', { as: M })).json as { mealId: string; chef: string | null; name: string; eaters: number; recipe: unknown }[];
    expect(rows.map((r) => r.mealId)).toEqual(['sat-d', 'sun-b', 'sun-d', 'mon-b', 'mon-l', 'mon-d', 'tue-b', 'tue-d', 'wed-b']);
    const eggs = rows.find((r) => r.mealId === 'tue-b')!;
    expect(eggs).toMatchObject({ chef: 'Golfi', name: 'Eggs', recipe: { kind: 'text', servings: 40 } });
    expect(eggs.eaters).toBeGreaterThanOrEqual(2);
    // Saturday dinner: the Sunday arrival does not eat it.
    expect(rows.find((r) => r.mealId === 'sat-d')!.eaters).toBe(eggs.eaters - 1);
    expect(JSON.stringify(rows)).not.toContain('@');
    // Its shopping table is titled with the recipe's name.
    const menus = (await call('/manager/shopping/menus', { as: M })).json as { mealId: string; menu: string }[];
    expect(menus.find((m) => m.mealId === 'tue-b')?.menu).toBe('Eggs');
  });

  it('the Suggest ingredients routes are gone', async () => {
    expect((await call('/manager/shopping/suggest', { as: M })).status).toBe(404);
    expect((await call('/manager/shopping/menus/mon-d/suggest', { as: M, method: 'POST', body: { lang: 'en' } })).status).toBe(404);
  });
});

describe('the Attendees page counts kitchen shifts', () => {
  it('per person', () => {
    const base = { nickname: null, going: 'yes', submittedAt: null, arrive: 'Sat', depart: 'Wed', homePlace: null, travelMode: null, carSeats: null, vanDriver: false, diet: [], allergy: '' };
    const rows = buildAttendees([{ ...base, email: 'a@example.com' }, { ...base, email: 'b@example.com' }], [],
      [{ email: 'a@example.com', role: 'chef' }, { email: 'a@example.com', role: 'clean' }, { email: 'a@example.com', role: 'cook' }], [], []);
    expect(Object.fromEntries(rows.map((r) => [r.email, r.shifts]))).toEqual({ 'a@example.com': 3, 'b@example.com': 0 });
  });
});

describe('the registration date slider', () => {
  const opens = Date.parse('2026-12-07T09:00:00+01:00');
  const closes = Date.parse('2026-12-20T23:59:00+01:00');
  const span = sliderSpan(opens, closes, Date.parse('2027-01-09'), Date.parse('2026-11-28T12:00:00Z'));
  const day = (ms: number) => calendarDay(ms, span.min);

  it('spans whole days, from a week before today to the trip', () => {
    expect(new Date(span.min).toISOString()).toBe('2026-11-21T00:00:00.000Z'); // the tests run in UTC
    expect(span.max).toBe(Date.parse('2027-01-09'));
  });
  it('puts a handle on today exactly where today\'s marker is, whatever the time of day; the ends at 0% and 100%', () => {
    const now = Date.parse('2026-11-28T12:00:00Z');
    const openingToday = Date.parse('2026-11-28T09:00:00Z'), closingToday = Date.parse('2026-11-28T23:59:00Z');
    expect(dayPct(openingToday, span)).toBe(dayPct(now, span));
    expect(dayPct(closingToday, span)).toBe(dayPct(now, span));
    expect(dayPct(span.min, span)).toBe(0);
    expect(dayPct(span.max + 5 * 3600_000, span)).toBe(100);
    expect(dayPct(span.min - 2 * DAY_MS, span)).toBe(0);
  });
  it('moves a date by whole days, keeping its time of day', () => {
    const moved = dragTo('opens', day(opens) - 3, { opens, closes }, span.min);
    expect(new Date(moved.opens).toISOString()).toBe('2026-12-04T08:00:00.000Z');
    expect(moved.closes).toBe(closes);
  });
  it('keeps opening at least a day before closing', () => {
    expect(dragTo('opens', day(closes) + 5, { opens, closes }, span.min).opens).toBe(closes - DAY_MS);
    expect(dragTo('closes', day(opens) - 5, { opens, closes }, span.min).closes).toBe(opens + DAY_MS);
  });
});
