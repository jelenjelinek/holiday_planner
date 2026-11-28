import { describe, expect, it } from 'vitest';
import { recipeOf, recipeSchema } from '../shared/schema';
import { call } from './helpers';

const M = 'manager@maptiler.com';
const open = () => call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
const close = () => call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'closed' } });
const putRecipe = (as: string, mealId: string, body: unknown) => call(`/meals/${mealId}/recipe`, { as, method: 'PUT', body });
const meal = async (mealId: string, as = M) => ((await call('/trip', { as })).json.meals as { id: string }[]).find((m) => m.id === mealId) as Record<string, unknown>;
const kitchenSlot = async (mealId: string) => ((await call('/manager/kitchen', { as: M })).json.slots as { id: string }[]).find((s) => s.id === mealId) as Record<string, unknown>;

describe('recipeSchema', () => {
  const ok = (v: unknown) => recipeSchema.safeParse(v).success;
  it('takes either a link or a typed recipe with its servings', () => {
    expect(ok({ kind: 'link', url: 'https://example.com/goulash' })).toBe(true);
    expect(ok({ kind: 'text', text: 'Brown the onions…', servings: 12 })).toBe(true);
    expect(ok(null)).toBe(true);
  });
  it('takes a web address without https:// (and adds it), and a typed recipe without servings', () => {
    expect(recipeSchema.parse({ kind: 'link', url: 'www.example.com/goulash' })).toEqual({ kind: 'link', url: 'https://www.example.com/goulash' });
    expect(recipeSchema.parse({ kind: 'link', url: ' example.com/r ' })).toEqual({ kind: 'link', url: 'https://example.com/r' });
    expect(ok({ kind: 'text', text: 'Soup: 2 kg potatoes' })).toBe(true);
    expect(recipeOf({ recipeText: 'Soup' })).toEqual({ kind: 'text', text: 'Soup' });
  });
  it('refuses both at once, links that are not web pages, and servings that are not a positive whole number', () => {
    expect(ok({ kind: 'link', url: 'https://example.com', text: 'x', servings: 4 })).toBe(false);
    expect(ok({ kind: 'link', url: 'javascript:alert(1)' })).toBe(false);
    expect(ok({ kind: 'link', url: 'ftp://example.com/r' })).toBe(false);
    expect(ok({ kind: 'link', url: 'not a link' })).toBe(false);
    expect(ok({ kind: 'text', text: '  ', servings: 4 })).toBe(false);
    for (const servings of [0, -2, 2.5, '4', 201]) expect(ok({ kind: 'text', text: 'Soup', servings })).toBe(false);
    expect(ok({ url: 'https://example.com' })).toBe(false);
  });
  it('reads back from the meal columns', () => {
    expect(recipeOf({ recipeUrl: 'https://example.com/r' })).toEqual({ kind: 'link', url: 'https://example.com/r' });
    expect(recipeOf({ recipeText: 'Soup', recipeServings: 8 })).toEqual({ kind: 'text', text: 'Soup', servings: 8 });
    expect(recipeOf({})).toBeNull();
  });
});

describe('the chef adds a recipe during registration', () => {
  const CHEF = 'recipe.chef@maptiler.com';
  const OTHER = 'recipe.helper@maptiler.com';
  it('only the meal\'s chef (or a manager) can add it; one kind replaces the other; managers see it on the Kitchen page', async () => {
    await open();
    for (const who of [CHEF, OTHER]) await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', arrive: 'Sat' } });
    await call('/me/shifts', { as: CHEF, method: 'PUT', body: { shifts: [{ mealId: 'mon-d', role: 'chef' }, { mealId: 'tue-d', role: 'clean' }] } });
    await call('/me/shifts', { as: OTHER, method: 'PUT', body: { shifts: [{ mealId: 'mon-d', role: 'cook' }] } });

    expect(await putRecipe(OTHER, 'mon-d', { kind: 'link', url: 'https://example.com/r' })).toMatchObject({ status: 403, json: { error: 'not_chef' } });
    expect(await putRecipe(CHEF, 'wed-c', { kind: 'link', url: 'https://example.com/r' })).toMatchObject({ status: 404 });
    expect(await putRecipe(CHEF, 'mon-d', { kind: 'text', text: 'Soup', servings: 0 })).toMatchObject({ status: 400, json: { error: 'recipe_invalid' } });
    expect(await putRecipe(CHEF, 'mon-d', { kind: 'link', url: 'javascript:alert(1)' })).toMatchObject({ status: 400, json: { error: 'recipe_invalid' } });

    expect((await putRecipe(CHEF, 'mon-d', { kind: 'link', url: 'https://example.com/goulash' })).status).toBe(200);
    expect(recipeOf(await kitchenSlot('mon-d'))).toEqual({ kind: 'link', url: 'https://example.com/goulash' });

    expect((await putRecipe(CHEF, 'mon-d', { kind: 'text', text: 'Brown the onions.\nAdd paprika.', servings: 30 })).status).toBe(200);
    expect(await kitchenSlot('mon-d')).toMatchObject({ recipeUrl: null, recipeText: 'Brown the onions.\nAdd paprika.', recipeServings: 30 });
    // Attendees see it too (the trip's meals), like the menu.
    expect(recipeOf(await meal('mon-d', OTHER))).toEqual({ kind: 'text', text: 'Brown the onions.\nAdd paprika.', servings: 30 });

    expect((await putRecipe(CHEF, 'mon-d', null)).status).toBe(200);
    expect(recipeOf(await kitchenSlot('mon-d'))).toBeNull();
  });

  it('leaving the chef role (or starting over) removes the recipe', async () => {
    const who = 'recipe.leaver@maptiler.com';
    await open();
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', arrive: 'Sat' } });
    await call('/me/shifts', { as: who, method: 'PUT', body: { shifts: [{ mealId: 'tue-d', role: 'chef' }] } });
    expect((await putRecipe(who, 'tue-d', { kind: 'link', url: 'https://example.com/r' })).status).toBe(200);
    await call('/me/shifts', { as: who, method: 'PUT', body: { shifts: [{ mealId: 'tue-d', role: 'cook' }] } });
    expect(recipeOf(await kitchenSlot('tue-d'))).toBeNull();

    await call('/me/shifts', { as: who, method: 'PUT', body: { shifts: [{ mealId: 'tue-d', role: 'chef' }] } });
    expect((await putRecipe(who, 'tue-d', { kind: 'text', text: 'Pasta', servings: 20 })).status).toBe(200);
    await call('/me/participant', { as: who, method: 'DELETE' });
    expect(recipeOf(await kitchenSlot('tue-d'))).toBeNull();
  });

  it('while registration is closed only managers can change it', async () => {
    const who = 'recipe.late@maptiler.com';
    await open();
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', arrive: 'Sat' } });
    await call('/me/shifts', { as: who, method: 'PUT', body: { shifts: [{ mealId: 'sun-d', role: 'chef' }] } });
    await close();
    expect(await putRecipe(who, 'sun-d', { kind: 'link', url: 'https://example.com/r' })).toMatchObject({ status: 409, json: { error: 'registration_closed' } });
    expect((await putRecipe(M, 'sun-d', { kind: 'link', url: 'https://example.com/r' })).status).toBe(200);
  });
});
