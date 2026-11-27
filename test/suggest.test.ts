import { afterEach, describe, expect, it, vi } from 'vitest';
import { placeSuggestions, settleDrafts } from '../shared/shopping';
import type { ShoppingLine } from '../shared/types';
import { cleanSuggestion, suggestPrompt } from '../worker/services/suggest';
import { call } from './helpers';

const M = 'manager@maptiler.com';
const CHEF = 'suggest.chef@maptiler.com';
const empty = (line: number): ShoppingLine => ({ line, item: '', qty: null, unit: '', shop: '' });

describe('suggested shopping lines', () => {
  it('fill empty rows first, then new rows, never over a filled one, skipping items already listed', () => {
    const lines = [empty(0), { line: 1, item: 'Eggs', qty: 60, unit: 'pcs', shop: 'CZ' }, empty(2)];
    const placed = placeSuggestions(lines, [
      { item: 'eggs', qty: 90, unit: 'pcs', shop: 'CZ' }, // already listed (case-insensitive)
      { item: 'Butter', qty: 0.5, unit: 'kg', shop: 'CH' },
      { item: 'Máslo', qty: 1, unit: 'kg', shop: 'CH' },
      { item: 'Maslo', qty: 1, unit: 'kg', shop: 'CH' }, // repeats the previous one without accents
      { item: 'Bread', qty: 3, unit: 'pcs', shop: 'CH' },
      { item: 'Chives', qty: 2, unit: 'pack', shop: 'CH' }, // past the limit of 4 lines
    ], 4);
    expect(placed.map((l) => [l.line, l.item])).toEqual([[0, 'Butter'], [2, 'Máslo'], [3, 'Bread']]);
  });

  it('keep only valid lines from Claude', () => {
    expect(cleanSuggestion([
      { item: '  Rice ', qty: 3.04, unit: 'kg', shop: 'CZ' },
      { item: 'rice', qty: 1, unit: 'kg', shop: 'CZ' }, // repeat
      { item: '', qty: 1, unit: 'kg', shop: 'CZ' },
      { item: 'Salt', qty: 0, unit: 'g', shop: 'CZ' },
      { item: 'Lime', qty: 6, unit: 'pcs', shop: 'Lidl' },
      { item: 'Tiny', qty: 0.01, unit: 'g', shop: 'CH' },
      'nonsense',
    ])).toEqual([
      { item: 'Rice', qty: 3, unit: 'kg', shop: 'CZ' },
      { item: 'Tiny', qty: 0.1, unit: 'g', shop: 'CH' },
    ]);
  });

  it('send only the dish, the meal and head counts', () => {
    const p = suggestPrompt({ menu: ' Scrambled eggs ', day: 'Tue', slot: 'Breakfast', servings: 23, diets: [['vegan'], ['vegan', 'gluten'], []], lang: 'cs' });
    expect(p.user).toBe('Dish: "Scrambled eggs"\nMeal: Tuesday breakfast\nPeople eating: 23\nDiets among them: 2 vegan, 1 gluten-free\nWrite the item names in Czech.');
    expect(suggestPrompt({ menu: 'X', day: 'Sun', slot: 'Dinner', servings: 1, diets: [[]], lang: 'en' }).user).toContain('Diets among them: none');
  });

  it('send the list so far when asked again, to be improved', () => {
    const p = suggestPrompt({ menu: 'Risotto', day: 'Mon', slot: 'Dinner', servings: 20, diets: [], lang: 'en', current: [
      { item: 'Rice', qty: 2, unit: 'kg', shop: 'CZ' }, { item: 'Parmesan', qty: null, unit: '', shop: '' },
    ] });
    expect(p.user.split('\n').slice(-3)).toEqual(['Current list (improve it):', '- "Rice", 2 kg, CZ', '- "Parmesan", ? ?, ?']);
    expect(p.system).toContain('improve it and return the complete list');
  });
});

describe('suggest and save-all endpoints', () => {
  afterEach(() => vi.restoreAllMocks());

  it('asks Claude for a menu and returns cleaned lines without saving; keeps them in one request', async () => {
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: CHEF, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', diet: ['vegetarian'] } });
    expect((await call('/me/shifts', { as: CHEF, method: 'PUT', body: { shifts: [{ mealId: 'mon-d', role: 'chef' }] } })).status).toBe(200);
    expect((await call('/meals/mon-d/menu', { as: CHEF, method: 'PUT', body: { menu: 'Test risotto' } })).status).toBe(200);

    expect((await call('/manager/shopping/suggest', { as: M })).json).toEqual({ enabled: true });

    // Claude's answer, as the Messages API returns it (structured output in a text block).
    const answer = { lines: [{ item: 'Arborio rice', qty: 2.5, unit: 'kg', shop: 'CZ' }, { item: 'Parmesan', qty: 400, unit: 'g', shop: 'CH' }] };
    const sent: { url: string; body: any }[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const req = new Request(input as RequestInfo, init);
      sent.push({ url: req.url, body: await req.json() });
      return Response.json({
        id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', stop_reason: 'end_turn', stop_sequence: null,
        content: [{ type: 'text', text: JSON.stringify(answer) }], usage: { input_tokens: 10, output_tokens: 10 },
      });
    });
    const res = await call('/manager/shopping/menus/mon-d/suggest', { as: M, method: 'POST', body: { lang: 'en' } });
    expect(res.status).toBe(200);
    expect(res.json).toEqual(answer);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.url).toBe('https://api.anthropic.com/v1/messages');
    expect(sent[0]!.body.model).toBe('claude-haiku-5-5');
    const text = JSON.stringify(sent[0]!.body);
    expect(text).toContain('Test risotto');
    expect(text).toContain('1 vegetarian');
    expect(text).not.toContain('suggest.chef'); // no emails leave the app

    // Asking again sends the list so far; Claude gets it in the request.
    sent.length = 0;
    expect((await call('/manager/shopping/menus/mon-d/suggest', { as: M, method: 'POST', body: { lang: 'en', current: [{ item: 'Arborio rice', qty: 2.5, unit: 'kg', shop: 'CZ' }] } })).status).toBe(200);
    expect(JSON.stringify(sent[0]!.body)).toContain('Current list (improve it)');
    expect((await call('/manager/shopping/menus/mon-d/suggest', { as: M, method: 'POST', body: { lang: 'en', current: Array.from({ length: 41 }, () => ({ item: 'X', qty: 1, unit: 'g', shop: 'CZ' })) } })).status).toBe(400);

    // Nothing was saved.
    let menu = (await call('/manager/shopping/menus', { as: M })).json.find((m: { mealId: string }) => m.mealId === 'mon-d');
    expect(menu.lines.every((l: { item: string }) => l.item === '')).toBe(true);

    // A refusal (or any answer that is not a list) is an error, not an empty list.
    vi.mocked(globalThis.fetch).mockImplementation(async () => Response.json({
      id: 'msg_test2', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', stop_reason: 'refusal', stop_sequence: null,
      content: [], usage: { input_tokens: 10, output_tokens: 0 },
    }));
    expect((await call('/manager/shopping/menus/mon-d/suggest', { as: M, method: 'POST', body: { lang: 'en' } })).json).toEqual({ error: 'suggest_failed' });

    // Keep: all lines in one request, past the first 10 too.
    const keep = (lines: object[], as = M) => call('/manager/shopping/menus/mon-d/lines', { as, method: 'PUT', body: { lines } });
    expect((await keep([{ line: 0, ...answer.lines[0] }, { line: 12, ...answer.lines[1] }])).status).toBe(200);
    menu = (await call('/manager/shopping/menus', { as: M })).json.find((m: { mealId: string }) => m.mealId === 'mon-d');
    expect(menu.lines).toHaveLength(13);
    expect(menu.lines[0]).toEqual({ line: 0, ...answer.lines[0] });
    expect(menu.lines[12]).toEqual({ line: 12, ...answer.lines[1] });

    expect((await keep([{ line: 1, item: 'X', qty: 1, unit: '', shop: '' }, { line: 1, item: 'Y', qty: 1, unit: '', shop: '' }])).status).toBe(400);
    expect((await keep([{ line: 40, item: 'X', qty: 1, unit: '', shop: '' }])).status).toBe(400);
    expect((await keep([])).status).toBe(400);
    expect((await keep([{ line: 1, item: 'X', qty: 1, unit: '', shop: '' }], CHEF)).status).toBe(403);
    expect((await call('/manager/shopping/menus/mon-d/suggest', { as: CHEF, method: 'POST', body: { lang: 'en' } })).status).toBe(403);
    // A meal without a menu has nothing to suggest for.
    expect((await call('/manager/shopping/menus/sat-d/suggest', { as: M, method: 'POST', body: { lang: 'en' } })).json).toEqual({ error: 'menu_invalid' });
    expect((await call('/manager/shopping/menus/mon-d/suggest', { as: M, method: 'POST', body: { lang: 'de' } })).status).toBe(400);

    // At most 50 suggestions a day, failed ones included (3 so far): Claude is not called past the limit.
    for (let i = 3; i < 50; i++) await call('/manager/shopping/menus/mon-d/suggest', { as: M, method: 'POST', body: { lang: 'en' } });
    const calls = vi.mocked(globalThis.fetch).mock.calls.length;
    const over = await call('/manager/shopping/menus/mon-d/suggest', { as: M, method: 'POST', body: { lang: 'en' } });
    expect(over).toMatchObject({ status: 429, json: { error: 'suggest_limit' } });
    expect(vi.mocked(globalThis.fetch).mock.calls.length).toBe(calls);
  });
});

describe('suggestions that are not saved yet', () => {
  const lines = (...items: string[]): ShoppingLine[] => items.map((item, line) => (item ? { line, item, qty: 1, unit: 'kg', shop: 'CZ' } : empty(line)));
  const draft = (line: number, item: string): ShoppingLine => ({ line, item, qty: 2, unit: 'pcs', shop: 'CH' });

  it('stay on their rows; only one whose row was filled meanwhile moves, into a row nobody uses', () => {
    // Row 1 was filled (and saved) after the drafts were placed on rows 1, 3 and 5.
    const settled = settleDrafts(lines('Eggs', 'Salt', '', '', '', '', ''), [draft(1, 'Butter'), draft(3, 'Milk'), draft(5, 'Ham')], 10);
    expect(settled.map((d) => [d.line, d.item])).toEqual([[2, 'Butter'], [3, 'Milk'], [5, 'Ham']]);
  });

  it('do not move up when a draft above them is removed (Keep saves them where they are shown)', () => {
    const settled = settleDrafts(lines('Eggs', '', '', '', ''), [draft(3, 'Milk'), draft(4, 'Ham')], 10);
    expect(settled.map((d) => d.line)).toEqual([3, 4]);
  });

  it('drop a draft for an item saved meanwhile, and keep rows past the saved lines', () => {
    const settled = settleDrafts(lines('Eggs', 'Butter'), [draft(1, 'butter'), draft(12, 'Ham'), draft(12, 'Jam')], 15);
    expect(settled.map((d) => [d.line, d.item])).toEqual([[12, 'Ham'], [13, 'Jam']]);
  });
});
