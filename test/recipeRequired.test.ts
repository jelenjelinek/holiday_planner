import { describe, expect, it } from 'vitest';
import { KITCHEN_STEP } from '../shared/constants';
import { mealsMissingRecipe } from '../shared/schema';
import { call } from './helpers';

const M = 'manager@maptiler.com';
const open = () => call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
const going = (as: string) => call('/me/participant', { as, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed' } });
const shifts = (as: string, list: { mealId: string; role: string }[]) => call('/me/shifts', { as, method: 'PUT', body: { shifts: list } });
const recipe = (as: string, mealId: string, body: unknown) => call(`/meals/${mealId}/recipe`, { as, method: 'PUT', body });
const submit = (as: string) => call('/me/submit', { as, method: 'POST' });
const submittedAt = async (as: string) => (await call('/me/participant', { as })).json.submittedAt as string | null;
const LINK = { kind: 'link', url: 'https://example.com/recipe' };

describe('mealsMissingRecipe', () => {
  it('lists the meals someone is chef of that have neither a link nor a typed recipe', () => {
    const meals = [{ id: 'a', recipeUrl: 'https://example.com/a' }, { id: 'b', recipeText: 'Soup', recipeServings: 10 }, { id: 'c' }, { id: 'd', recipeText: 'Soup' }, { id: 'e', menu: 'Just a name' }];
    const chef = (...ids: string[]) => ids.map((mealId) => ({ mealId, role: 'chef' }));
    expect(mealsMissingRecipe(chef('a', 'b'), meals)).toEqual([]);
    // A typed recipe needs no servings now; a name alone is not a recipe.
    expect(mealsMissingRecipe(chef('a', 'c', 'd', 'e'), meals).map((m) => m.id)).toEqual(['c', 'e']);
    expect(mealsMissingRecipe([{ mealId: 'c', role: 'cook' }, { mealId: 'c', role: 'clean' }], meals)).toEqual([]);
  });
});

describe('a chef needs a recipe to submit', () => {
  it('refuses a chef without a recipe (recipe_required), accepts once it is added; the kitchen step does not wait for it', async () => {
    const chef = 'rr.chef@maptiler.com';
    await open();
    await going(chef);
    await shifts(chef, [{ mealId: 'mon-d', role: 'chef' }, { mealId: 'tue-d', role: 'clean' }]);
    expect((await call('/me/participant', { as: chef, method: 'PATCH', body: { step: KITCHEN_STEP + 1 } })).status).toBe(200);
    expect(await submit(chef)).toMatchObject({ status: 400, json: { error: 'recipe_required' } });
    expect((await recipe(chef, 'mon-d', { kind: 'text', text: 'Goulash', servings: 30 })).status).toBe(200);
    expect((await submit(chef)).status).toBe(200);
  });

  it('does not concern people who are not chefs', async () => {
    const helper = 'rr.helper@maptiler.com';
    await open();
    await going(helper);
    await shifts(helper, [{ mealId: 'sun-d', role: 'cook' }, { mealId: 'tue-d', role: 'clean' }]);
    expect((await submit(helper)).status).toBe(200);
  });

  it('a submitted chef who removes the recipe is withdrawn; changing it from link to text is not', async () => {
    const chef = 'rr.remover@maptiler.com';
    await open();
    await going(chef);
    await shifts(chef, [{ mealId: 'sun-b', role: 'chef' }, { mealId: 'mon-b', role: 'clean' }]);
    await recipe(chef, 'sun-b', LINK);
    expect((await submit(chef)).status).toBe(200);
    await recipe(chef, 'sun-b', { kind: 'text', text: 'Pancakes', servings: 40 });
    expect(await submittedAt(chef)).not.toBeNull();
    expect((await recipe(chef, 'sun-b', null)).status).toBe(200);
    expect(await submittedAt(chef)).toBeNull();
    expect(await submit(chef)).toMatchObject({ status: 400, json: { error: 'recipe_required' } });
  });

  it('a manager removing a chef\'s recipe withdraws that chef', async () => {
    const chef = 'rr.managed@maptiler.com';
    await open();
    await going(chef);
    await shifts(chef, [{ mealId: 'mon-l', role: 'chef' }, { mealId: 'mon-b', role: 'clean' }]);
    await recipe(chef, 'mon-l', LINK);
    expect((await submit(chef)).status).toBe(200);
    expect((await recipe(M, 'mon-l', null)).status).toBe(200);
    expect(await submittedAt(chef)).toBeNull();
  });

  it('a submitted person who becomes chef of a meal without a recipe is withdrawn; with a recipe already there, not', async () => {
    const who = 'rr.newchef@maptiler.com';
    await open();
    await going(who);
    await shifts(who, [{ mealId: 'sun-d', role: 'cook' }, { mealId: 'tue-d', role: 'clean' }]);
    expect((await submit(who)).status).toBe(200);
    // A manager prepared the recipe of Tuesday breakfast: taking it as chef keeps the registration.
    await recipe(M, 'tue-b', LINK);
    await shifts(who, [{ mealId: 'tue-b', role: 'chef' }, { mealId: 'tue-d', role: 'clean' }]);
    expect(await submittedAt(who)).not.toBeNull();
    // Wednesday breakfast has no recipe yet.
    await shifts(who, [{ mealId: 'wed-b', role: 'chef' }, { mealId: 'tue-d', role: 'clean' }]);
    expect(await submittedAt(who)).toBeNull();
  });
});
