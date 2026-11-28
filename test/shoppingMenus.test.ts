import { describe, expect, it } from 'vitest';
import { call } from './helpers';

const M = 'manager@maptiler.com';
const CHEF = 'shop.chef@maptiler.com';

describe('shopping per chef menu', () => {
  it('lists meals with a chef menu, each with 10 lines (more when rows are added); lines save, update and clear', async () => {
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: CHEF, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', nickname: 'Chefy' } });
    expect((await call('/me/shifts', { as: CHEF, method: 'PUT', body: { shifts: [{ mealId: 'sun-d', role: 'chef' }] } })).status).toBe(200);
    expect((await call('/meals/sun-d/menu', { as: CHEF, method: 'PUT', body: { menu: 'Test curry' } })).status).toBe(200);

    let menus = (await call('/manager/shopping/menus', { as: M })).json;
    const curry = menus.find((m: { mealId: string }) => m.mealId === 'sun-d');
    // The chef by name as everyone sees them (nickname), not the start of the email.
    expect(curry).toMatchObject({ menu: 'Test curry', day: 'Sun', chef: 'Chefy' });
    expect(curry.lines).toHaveLength(10);
    expect(curry.lines.every((l: { item: string; qty: number | null }) => l.item === '' && l.qty === null)).toBe(true);
    // Meals without a menu are not listed.
    expect(menus.find((m: { mealId: string }) => m.mealId === 'sat-d')).toBeUndefined();

    const put = (line: number, body: object, as = M) => call(`/manager/shopping/menus/sun-d/lines/${line}`, { as, method: 'PUT', body });
    expect((await put(2, { item: 'Rice', qty: 3, unit: 'kg', shop: 'CZ' })).status).toBe(200);
    expect((await put(2, { item: 'Rice', qty: 4, unit: 'kg', shop: 'CZ' })).status).toBe(200);
    menus = (await call('/manager/shopping/menus', { as: M })).json;
    expect(menus.find((m: { mealId: string }) => m.mealId === 'sun-d').lines[2]).toEqual({ line: 2, item: 'Rice', qty: 4, unit: 'kg', shop: 'CZ' });

    expect((await put(2, { item: '', qty: null, unit: '', shop: '' })).status).toBe(200);
    menus = (await call('/manager/shopping/menus', { as: M })).json;
    expect(menus.find((m: { mealId: string }) => m.mealId === 'sun-d').lines[2]).toEqual({ line: 2, item: '', qty: null, unit: '', shop: '' });

    // Added rows: a line past the first 10 saves, and the menu then lists every line up to it.
    expect((await put(14, { item: 'Limes', qty: 6, unit: 'pcs', shop: 'CH' })).status).toBe(200);
    menus = (await call('/manager/shopping/menus', { as: M })).json;
    let lines = menus.find((m: { mealId: string }) => m.mealId === 'sun-d').lines;
    expect(lines).toHaveLength(15);
    expect(lines[14]).toEqual({ line: 14, item: 'Limes', qty: 6, unit: 'pcs', shop: 'CH' });
    expect(lines[12]).toEqual({ line: 12, item: '', qty: null, unit: '', shop: '' });
    // Clearing it shrinks the menu back to 10 lines.
    expect((await put(14, { item: '', qty: null, unit: '', shop: '' })).status).toBe(200);
    menus = (await call('/manager/shopping/menus', { as: M })).json;
    lines = menus.find((m: { mealId: string }) => m.mealId === 'sun-d').lines;
    expect(lines).toHaveLength(10);
    expect((await put(39, { item: 'X', qty: 1, unit: '', shop: '' })).status).toBe(200);
    expect((await put(39, { item: '', qty: null, unit: '', shop: '' })).status).toBe(200);
    expect((await put(40, { item: 'X', qty: 1, unit: '', shop: '' })).status).toBe(400);
    expect((await put(-1, { item: 'X', qty: 1, unit: '', shop: '' })).status).toBe(400);
    expect((await put(1, { item: 'X', qty: 1, unit: '', shop: 'Lidl' })).status).toBe(400); // only CZ or CH
    expect((await call('/manager/shopping/menus/nope/lines/0', { as: M, method: 'PUT', body: { item: 'X', qty: 1, unit: '', shop: '' } })).status).toBe(404);
    expect((await put(0, { item: 'X', qty: 1, unit: '', shop: '' }, CHEF)).status).toBe(403);
    expect((await call('/manager/shopping/menus', { as: CHEF })).status).toBe(403);
  });
});
