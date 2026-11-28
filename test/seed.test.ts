import { env } from 'cloudflare:workers';
import { expect, it } from 'vitest';
import { call } from './helpers';

it('two first requests at once create the trip exactly once', async () => {
  await Promise.all([call('/trip', { as: 'a@maptiler.com' }), call('/trip', { as: 'b@maptiler.com' }), call('/me/participant', { as: 'c@maptiler.com' })]);
  const count = async (table: string) => (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{ n: number }>())!.n;
  expect(await count('trips')).toBe(1);
  expect(await count('meal_ingredients')).toBe(90);
  expect(await count('shopping_extras')).toBe(11);
  expect(await count('rooms')).toBe(13);
});
