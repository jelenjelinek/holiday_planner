// QA pass 1: cross-feature flows through the API (registration end to end, permissions on the Wave 1 endpoints,
// closed and scheduled registration). Fake addresses only.
import { describe, expect, it } from 'vitest';
import { KITCHEN_STEP, QUESTIONNAIRE_STEPS } from '../shared/constants';
import { recipeOf } from '../shared/schema';
import { call } from './helpers';

const MANAGER = 'manager@maptiler.com'; // in MANAGER_EMAILS (vitest.config.ts)
const setReg = (body: Record<string, unknown>) => call('/manager/trip', { as: MANAGER, method: 'PATCH', body });
const open = () => setReg({ registrationOverride: 'open' });
const close = () => setReg({ registrationOverride: 'closed' });
const me = (as: string) => call('/me/participant', { as });
const patch = (as: string, body: Record<string, unknown>) => call('/me/participant', { as, method: 'PATCH', body });
const kitchenSlot = async (mealId: string) =>
  ((await call('/manager/kitchen', { as: MANAGER })).json.slots as { id: string }[]).find((s) => s.id === mealId) as Record<string, any>;
/** A person's id as attendees see it (answers name people by id, never by email). */
const idOf = async (email: string) => (await call('/me', { as: email })).json.id as string;
const attendeeRow = async (email: string) =>
  ((await call('/manager/attendees', { as: MANAGER })).json as { email: string }[]).find((r) => r.email === email) as Record<string, any> | undefined;

describe('a whole attendee registration through the API', () => {
  const WHO = 'qa.flow.chef@maptiler.com';

  it('answers every step, is held at the kitchen step until both shifts are picked, adds a recipe, submits', async () => {
    await open();
    expect((await call('/me', { as: WHO })).json).toMatchObject({ email: WHO, isManager: false });
    expect((await call('/trip', { as: WHO })).json.registration).toBe('open');
    expect(QUESTIONNAIRE_STEPS).toEqual(['attend', 'travel', 'food', 'sleep', 'gear', 'review']);

    // attend
    expect((await patch(WHO, { going: 'yes', arrive: 'Sat', depart: 'Wed', skipassDays: 2, activities: ['ski', 'wellness'], step: 1 })).status).toBe(200);
    // travel
    expect((await patch(WHO, { homePlace: 'Brno', homeLon: 16.6, homeLat: 49.2, travelMode: 'ride', licence: true, vanDriver: true, step: KITCHEN_STEP })).status).toBe(200);

    // food & kitchen: diet saves on its own, but the step cannot be left without a cooking and a cleaning shift
    expect((await patch(WHO, { diet: ['vegetarian'], allergy: 'Walnuts', drinks: [] })).status).toBe(200);
    expect(await patch(WHO, { step: KITCHEN_STEP + 1 })).toMatchObject({ status: 400, json: { error: 'shifts_required' } });
    expect((await call('/me/shifts', { as: WHO, method: 'PUT', body: { shifts: [{ mealId: 'sat-d', role: 'chef' }] } })).status).toBe(200);
    expect(await patch(WHO, { step: KITCHEN_STEP + 1 })).toMatchObject({ status: 400, json: { error: 'shifts_required' } });
    expect(await call('/me/submit', { as: WHO, method: 'POST' })).toMatchObject({ status: 400, json: { error: 'shifts_required' } });
    expect((await call('/me/shifts', { as: WHO, method: 'PUT', body: { shifts: [{ mealId: 'sat-d', role: 'chef' }, { mealId: 'sun-b', role: 'clean' }] } })).status).toBe(200);

    // the chef's recipe: a link, then a typed recipe (replaces the link), then removed, then a link again to keep
    const recipe = (body: unknown) => call('/meals/sat-d/recipe', { as: WHO, method: 'PUT', body });
    expect((await recipe({ kind: 'link', url: 'https://example.com/wraps' })).status).toBe(200);
    expect(recipeOf(await kitchenSlot('sat-d'))).toEqual({ kind: 'link', url: 'https://example.com/wraps' });
    expect((await recipe({ kind: 'text', text: 'Roast the vegetables.', servings: 45 })).status).toBe(200);
    expect(recipeOf(await kitchenSlot('sat-d'))).toEqual({ kind: 'text', text: 'Roast the vegetables.', servings: 45 });
    expect((await recipe(null)).status).toBe(200);
    expect(recipeOf(await kitchenSlot('sat-d'))).toBeNull();
    expect((await recipe({ kind: 'link', url: 'https://example.com/wraps' })).status).toBe(200);
    expect((await call('/meals/sat-d/menu', { as: WHO, method: 'PUT', body: { menu: 'Wraps' } })).status).toBe(200);

    expect((await patch(WHO, { step: KITCHEN_STEP + 1 })).json.step).toBe(KITCHEN_STEP + 1);

    // sleep
    const room = ((await call('/trip', { as: WHO })).json.rooms as { id: string; ladiesOnly: boolean }[]).find((r) => !r.ladiesOnly)!;
    expect((await call('/me/bed', { as: WHO, method: 'PUT', body: { roomId: room.id, bedIndex: 0 } })).status).toBe(200);
    expect((await call('/me/roommates', { as: WHO, method: 'PUT', body: { emails: ['qa.flow.friend@maptiler.com'] } })).status).toBe(200);
    expect((await patch(WHO, { snores: false, ladiesRoom: false, step: 4 })).status).toBe(200);
    // gear
    expect((await call('/me/gear', { as: WHO, method: 'PUT', body: { itemIds: ['g1'] } })).status).toBe(200);
    expect((await patch(WHO, { gearNote: 'Can take a sledge', step: 5 })).status).toBe(200);

    // review and submit
    const submitted = await call('/me/submit', { as: WHO, method: 'POST' });
    expect(submitted.status).toBe(200);
    expect(submitted.json.submittedAt).toEqual(expect.any(String));

    // My Trip reads: my answers, my ride (no seat yet), my roommates; the managers see the registration
    expect((await me(WHO)).json).toMatchObject({ going: 'yes', arrive: 'Sat', diet: ['vegetarian'], submittedAt: submitted.json.submittedAt });
    expect((await call('/me/ride', { as: WHO })).status).toBe(200);
    // The friend is neither on the list nor registered: the wish comes back as typed.
    expect((await call('/me/roommates', { as: WHO })).json.people).toEqual(['qa.flow.friend@maptiler.com']);
    expect(await attendeeRow(WHO)).toMatchObject({ status: 'registered', chef: true, cook: true, clean: true, room: expect.any(String) });
    const kitchen = await call('/kitchen', { as: WHO });
    expect(kitchen.json.slots.find((s: { id: string }) => s.id === 'sat-d').chef).toEqual([await idOf(WHO)]);
  });

  it('dropping below the required shifts after submitting withdraws the registration', async () => {
    await open();
    expect((await call('/me/shifts', { as: WHO, method: 'PUT', body: { shifts: [{ mealId: 'sat-d', role: 'chef' }] } })).status).toBe(200);
    expect((await me(WHO)).json.submittedAt).toBeNull();
    expect((await attendeeRow(WHO))?.status).toBe('inProgress');
    // the recipe stays: still the chef
    expect(recipeOf(await kitchenSlot('sat-d'))).toMatchObject({ kind: 'link', url: 'https://example.com/wraps' }); // the recipe now also carries its name (the menu)
    await call('/me/shifts', { as: WHO, method: 'PUT', body: { shifts: [{ mealId: 'sat-d', role: 'chef' }, { mealId: 'sun-b', role: 'clean' }] } });
    expect((await call('/me/submit', { as: WHO, method: 'POST' })).status).toBe(200);
  });

  it('start over clears answers, shifts, bed, gear, recipe and menu; the chef place is free again', async () => {
    await open();
    await patch(WHO, { nickname: 'QA Chef' });
    const r = await call('/me/participant', { as: WHO, method: 'DELETE' });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ going: null, submittedAt: null, step: 0, nickname: 'QA Chef' });
    expect((await call('/me/shifts', { as: WHO })).json).toEqual([]);
    expect((await call('/me/roommates', { as: WHO })).json.people).toEqual([]);
    const slot = await kitchenSlot('sat-d');
    expect(slot.chef).toEqual([]);
    expect(slot.menu).toBe('');
    expect(recipeOf(slot)).toBeNull();
    const myId = await idOf(WHO);
    const beds = (await call('/beds', { as: WHO })).json as { person: string }[];
    expect(beds.some((b) => b.person === myId)).toBe(false);
    const gear = (await call('/trip', { as: WHO })).json.gear as { id: string; carrier: string | null }[];
    expect(gear.find((g) => g.id === 'g1')?.carrier).toBeNull();
    expect((await attendeeRow(WHO))?.status).toBe('inProgress');

    // someone else can now be the chef of that meal
    const NEXT = 'qa.flow.nextchef@maptiler.com';
    await patch(NEXT, { going: 'yes', arrive: 'Sat' });
    expect((await call('/me/shifts', { as: NEXT, method: 'PUT', body: { shifts: [{ mealId: 'sat-d', role: 'chef' }] } })).status).toBe(200);
  });

  it('people not coming submit without shifts and are listed as not going', async () => {
    await open();
    const NO = 'qa.flow.notcoming@maptiler.com';
    expect(await call('/me/submit', { as: NO, method: 'POST' })).toMatchObject({ status: 400, json: { error: 'going_required' } });
    await patch(NO, { going: 'no' });
    expect((await call('/me/submit', { as: NO, method: 'POST' })).status).toBe(200);
    expect((await attendeeRow(NO))?.status).toBe('notGoing');
    expect(await call('/me/shifts', { as: NO, method: 'PUT', body: { shifts: [{ mealId: 'mon-b', role: 'clean' }] } }))
      .toMatchObject({ status: 409, json: { error: 'not_going' } });
  });

  it('a Sunday arrival cannot take Saturday shifts', async () => {
    await open();
    const SUN = 'qa.flow.sunday@maptiler.com';
    await patch(SUN, { going: 'yes', arrive: 'Sun' });
    expect(await call('/me/shifts', { as: SUN, method: 'PUT', body: { shifts: [{ mealId: 'sat-d', role: 'clean' }, { mealId: 'mon-l', role: 'cook' }] } }))
      .toMatchObject({ status: 409, json: { error: 'shift_before_arrival' } });
    expect((await call('/me/shifts', { as: SUN, method: 'PUT', body: { shifts: [{ mealId: 'sun-d', role: 'clean' }, { mealId: 'mon-l', role: 'cook' }] } })).status).toBe(200);
  });
});

describe('manager vs attendee on the Wave 1 endpoints', () => {
  const ATT = 'qa.perm.attendee@maptiler.com';

  it('every manager page and action is refused to attendees and to signed-out callers', async () => {
    const reads = ['/overview', '/participants', '/attendees', '/employees', '/kitchen', '/shopping', '/shopping/menus', '/transport', '/seating', '/excel'];
    for (const path of reads) {
      expect([path, (await call(`/manager${path}`, { as: ATT })).status]).toEqual([path, 403]);
      expect([path, (await call(`/manager${path}`)).status]).toEqual([path, 401]);
      expect([path, (await call(`/manager${path}`, { as: MANAGER })).status]).toEqual([path, 200]);
    }
    const writes: [string, string, unknown][] = [
      ['POST', '/excel/sync', undefined],
      ['PATCH', '/trip', { registrationOverride: 'open' }],
      ['POST', '/employees/import', { employees: [{ email: 'qa.someone@maptiler.com', firstName: 'Q', lastName: 'A' }] }],
      ['DELETE', '/employees', undefined],
      ['PATCH', `/participants/${ATT}`, { going: 'yes' }],
      ['POST', '/meals/sat-d/synced', undefined],
      ['PATCH', '/vehicles/v1', { area: 'brno' }],
      ['PUT', '/seats', { direction: 'to', email: ATT, vehicleId: 'v1', seatIndex: 1 }],
    ];
    for (const [method, path, body] of writes) {
      expect([method, path, (await call(`/manager${path}`, { as: ATT, method, body })).status]).toEqual([method, path, 403]);
    }
  });

  it('"Update my Excel" is off without its secrets: status says so, the button answers 503 excel_off', async () => {
    expect((await call('/manager/excel', { as: MANAGER })).json).toMatchObject({ enabled: false });
    expect(await call('/manager/excel/sync', { as: MANAGER, method: 'POST' })).toMatchObject({ status: 503, json: { error: 'excel_off' } });
    // the CSRF guard comes first
    expect((await call('/manager/excel/sync', { as: MANAGER, method: 'POST', csrf: false })).status).toBe(403);
  });

  it('the recipe: a manager may set it on any cooked meal without being its chef; nobody on the whole-house clean-up', async () => {
    await open();
    expect((await call('/meals/wed-b/recipe', { as: MANAGER, method: 'PUT', body: { kind: 'text', text: 'Leftovers.', servings: 45 } })).status).toBe(200);
    expect(recipeOf(await kitchenSlot('wed-b'))).toEqual({ kind: 'text', text: 'Leftovers.', servings: 45 });
    expect((await call('/meals/wed-c/recipe', { as: MANAGER, method: 'PUT', body: null })).status).toBe(404);
    expect((await call('/meals/no-such-meal/recipe', { as: MANAGER, method: 'PUT', body: null })).status).toBe(404);
    expect(await call('/meals/wed-b/recipe', { as: ATT, method: 'PUT', body: null })).toMatchObject({ status: 403, json: { error: 'not_chef' } });
    expect((await call('/meals/wed-b/recipe', { method: 'PUT', body: null })).status).toBe(401);
    expect((await call('/meals/wed-b/recipe', { as: MANAGER, method: 'PUT', body: null, csrf: false })).status).toBe(403);
    await call('/meals/wed-b/recipe', { as: MANAGER, method: 'PUT', body: null });
  });

  it('only @maptiler.com addresses can be edited by a manager', async () => {
    expect(await call('/manager/participants/someone@example.com', { as: MANAGER, method: 'PATCH', body: { going: 'yes' } }))
      .toMatchObject({ status: 400, json: { error: 'bad_email' } });
  });
});

describe('closed and scheduled registration', () => {
  const ATT = 'qa.closed.attendee@maptiler.com';
  const attendeeWrites: [string, string, unknown][] = [
    ['PATCH', '/me/participant', { going: 'no' }],
    ['POST', '/me/submit', undefined],
    ['DELETE', '/me/participant', undefined],
    ['PUT', '/me/shifts', { shifts: [] }],
    ['PUT', '/meals/tue-b/menu', { menu: 'Eggs' }],
    ['PUT', '/meals/tue-b/recipe', null],
    ['PUT', '/me/bed', null],
    ['PUT', '/me/gear', { itemIds: [] }],
    ['PUT', '/me/roommates', { emails: [] }],
    ['PUT', '/me/ridemates', { emails: [] }],
  ];
  const reads = ['/me', '/trip', '/people', '/kitchen', '/beds', '/bed-holds', '/start-groups', '/travel-groups', '/me/participant', '/me/shifts', '/me/ride', '/me/roommates', '/me/ridemates'];

  async function registered() {
    await open();
    await patch(ATT, { going: 'yes', arrive: 'Sat' });
    await call('/me/shifts', { as: ATT, method: 'PUT', body: { shifts: [{ mealId: 'tue-b', role: 'chef' }, { mealId: 'tue-d', role: 'clean' }] } });
    // A chef needs the recipe to submit.
    expect((await call('/meals/tue-b/recipe', { as: ATT, method: 'PUT', body: { kind: 'link', url: 'https://example.com/eggs' } })).status).toBe(200);
    expect((await call('/me/submit', { as: ATT, method: 'POST' })).status).toBe(200);
  }

  async function expectReadOnly(state: string) {
    expect((await call('/trip', { as: ATT })).json.registration).toBe(state);
    for (const [method, path, body] of attendeeWrites) {
      const r = await call(path, { as: ATT, method, body });
      expect([method, path, r.status, r.json?.error]).toEqual([method, path, 409, 'registration_closed']);
    }
    for (const path of reads) expect([path, (await call(path, { as: ATT })).status]).toEqual([path, 200]);
    // nothing changed
    expect((await me(ATT)).json).toMatchObject({ going: 'yes', submittedAt: expect.any(String) });
    expect((await call('/me/shifts', { as: ATT })).json).toHaveLength(2);
  }

  it('closed now: every attendee write is refused with registration_closed, reads still work', async () => {
    await registered();
    await close();
    await expectReadOnly('closed');
    // managers still write, for themselves and for others
    expect((await patch(MANAGER, { going: 'no' })).status).toBe(200);
    expect((await call(`/manager/participants/${ATT}`, { as: MANAGER, method: 'PATCH', body: { allergy: 'Peanuts' } })).status).toBe(200);
    expect((await me(ATT)).json.allergy).toBe('Peanuts');
  });

  it('follow dates: before the opening date it is scheduled (read-only), between the dates open, after them closed', async () => {
    await registered();
    const day = 24 * 3600 * 1000;
    const iso = (ms: number) => new Date(Date.now() + ms).toISOString();

    expect((await setReg({ registrationOverride: null, registrationOpens: iso(2 * day), registrationCloses: iso(9 * day) })).status).toBe(200);
    await expectReadOnly('scheduled');
    expect((await call('/manager/overview', { as: MANAGER })).status).toBe(200);

    await setReg({ registrationOpens: iso(-2 * day), registrationCloses: iso(-day) });
    await expectReadOnly('closed');

    await setReg({ registrationOpens: iso(-day), registrationCloses: iso(day) });
    expect((await call('/trip', { as: ATT })).json.registration).toBe('open');
    expect((await patch(ATT, { allergy: 'None' })).status).toBe(200);

    // "Open now" wins over dates in the future, "Close now" over dates that are open
    await setReg({ registrationOverride: 'open', registrationOpens: iso(5 * day), registrationCloses: iso(9 * day) });
    expect((await call('/trip', { as: ATT })).json.registration).toBe('open');
    await setReg({ registrationOverride: 'closed', registrationOpens: iso(-day), registrationCloses: iso(day) });
    expect((await call('/trip', { as: ATT })).json.registration).toBe('closed');
  });

  it('refuses trip settings that are not dates or overrides', async () => {
    expect((await setReg({ registrationOverride: 'maybe' })).status).toBe(400);
    expect((await setReg({ registrationOpens: 'next monday' })).status).toBe(400);
    expect((await setReg({ name: 'Another trip' })).status).toBe(400);
  });
});
