import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { SHOPPING_TEXT_MAX } from '../shared/schema';
import { getDb } from '../worker/db/client';
import * as t from '../worker/db/schema';
import { shoppingTextOf } from '../worker/services/shopping';
import { ensureTrip } from '../worker/services/trip';
import { call } from './helpers';

const M = 'manager@maptiler.com';
const CHEF = 'shop.chef@maptiler.com';
const menuOf = async (mealId: string) => ((await call('/manager/shopping/menus', { as: M })).json as { mealId: string }[]).find((m) => m.mealId === mealId) as Record<string, unknown> | undefined;
const putText = (mealId: string, text: unknown, as = M) => call(`/manager/shopping/menus/${mealId}/text`, { as, method: 'PUT', body: { text } });

describe('the shopping list per meal (free text)', () => {
  it('lists meals with a recipe, with the chef and head count; managers write the list as text (up to 4000 characters)', async () => {
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: CHEF, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', nickname: 'Chefy' } });
    expect((await call('/me/shifts', { as: CHEF, method: 'PUT', body: { shifts: [{ mealId: 'sun-d', role: 'chef' }] } })).status).toBe(200);
    expect((await call('/meals/sun-d/menu', { as: CHEF, method: 'PUT', body: { menu: 'Test curry' } })).status).toBe(200);

    expect(await menuOf('sun-d')).toMatchObject({ menu: 'Test curry', day: 'Sun', chef: 'Chefy', eaters: 1, text: '', fromLines: false });
    expect(await menuOf('sat-d')).toBeUndefined(); // no recipe, no list

    const list = 'Rice 4 kg (CZ)\nCoconut milk 6 cans\nLimes 10';
    expect((await putText('sun-d', `${list}\n\n`)).status).toBe(200);
    expect(await menuOf('sun-d')).toMatchObject({ text: list, fromLines: false }); // trailing blank lines dropped
    expect(SHOPPING_TEXT_MAX).toBeGreaterThanOrEqual(2000);
    expect((await putText('sun-d', 'x'.repeat(SHOPPING_TEXT_MAX))).status).toBe(200);
    expect((await putText('sun-d', 'x'.repeat(SHOPPING_TEXT_MAX + 1))).status).toBe(400);
    expect((await putText('sun-d', '')).status).toBe(200);
    expect(await menuOf('sun-d')).toMatchObject({ text: '' });
    expect((await putText('nope', 'Rice')).status).toBe(404);
  });

  it('is for managers only', async () => {
    expect((await putText('sun-d', 'Rice', CHEF)).status).toBe(403);
    expect((await call('/manager/shopping/menus', { as: CHEF })).status).toBe(403);
  });

  it('shows the older shopping lines as text until the text is saved; the lines stay in their table', async () => {
    const db = getDb(env.DB);
    const trip = await ensureTrip(db);
    await call('/me/shifts', { as: CHEF, method: 'PUT', body: { shifts: [{ mealId: 'mon-d', role: 'chef' }] } });
    await call('/meals/mon-d/menu', { as: CHEF, method: 'PUT', body: { menu: 'Old soup' } });
    await db.insert(t.shoppingLines).values([
      { tripId: trip.id, mealId: 'mon-d', line: 1, item: 'Potatoes', qty: 5, unit: 'kg', shop: 'CZ' },
      { tripId: trip.id, mealId: 'mon-d', line: 0, item: 'Leek', qty: 2, unit: '', shop: '' },
      { tripId: trip.id, mealId: 'mon-d', line: 3, item: '', qty: null, unit: '', shop: '' },
    ]);
    expect(await menuOf('mon-d')).toMatchObject({ text: 'Leek 2\nPotatoes 5 kg (CZ)', fromLines: true });
    expect((await putText('mon-d', 'Leek 3')).status).toBe(200);
    expect(await menuOf('mon-d')).toMatchObject({ text: 'Leek 3', fromLines: false });
    expect((await db.select().from(t.shoppingLines)).length).toBe(3);
    // A text saved empty stays empty (the old lines do not come back).
    await putText('mon-d', '');
    expect(await menuOf('mon-d')).toMatchObject({ text: '', fromLines: false });
    expect(shoppingTextOf({ id: 'x', shoppingText: null }, [])).toEqual({ text: '', fromLines: false });
  });
});
