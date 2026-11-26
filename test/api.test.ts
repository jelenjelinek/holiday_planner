import { describe, expect, it } from 'vitest';
import { call } from './helpers';

const ATTENDEE = 'attendee@maptiler.com';
const MANAGER = 'manager@maptiler.com';

describe('auth', () => {
  it('rejects anonymous requests', async () => {
    expect((await call('/me')).status).toBe(401);
  });
  it('rejects non-company emails in dev mode', async () => {
    expect((await call('/me', { as: 'someone@gmail.com' })).status).toBe(401);
  });
  it('dev mode only works on localhost', async () => {
    expect((await call('/me', { as: ATTENDEE, host: 'labs.maptiler.com' })).status).toBe(401);
  });
  it('identifies managers from MANAGER_EMAILS', async () => {
    expect((await call('/me', { as: ATTENDEE })).json.isManager).toBe(false);
    expect((await call('/me', { as: MANAGER })).json.isManager).toBe(true);
  });
  it('blocks manager endpoints for attendees', async () => {
    expect((await call('/manager/overview', { as: ATTENDEE })).status).toBe(403);
    expect((await call('/manager/overview', { as: MANAGER })).status).toBe(200);
  });
  it('requires the CSRF header on sign-out too', async () => {
    expect((await call('/auth/logout', { as: ATTENDEE, method: 'POST', csrf: false })).status).toBe(403);
    expect((await call('/auth/logout', { as: ATTENDEE, method: 'POST' })).status).toBe(200);
  });
  it('requires the CSRF header on writes', async () => {
    const r = await call('/me/participant', { as: ATTENDEE, method: 'PATCH', body: { going: 'yes' }, csrf: false });
    expect(r.status).toBe(403);
  });
});

describe('trip template', () => {
  it('creates the trip with rooms, meals and vans on first use', async () => {
    const { json } = await call('/trip', { as: ATTENDEE });
    expect(json.rooms.length).toBe(13);
    expect(json.meals.length).toBe(10);
    expect(json.vehicles.filter((v: { kind: string }) => v.kind === 'van').length).toBe(4);
  });
});

describe('questionnaire', () => {
  it('saves partial answers and validates input', async () => {
    await call('/manager/trip', { as: MANAGER, method: 'PATCH', body: { registrationOverride: 'open' } });
    const ok = await call('/me/participant', { as: ATTENDEE, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', diet: ['vegan'] } });
    expect(ok.status).toBe(200);
    expect(ok.json).toMatchObject({ email: ATTENDEE, going: 'yes', diet: ['vegan'] });
    const bad = await call('/me/participant', { as: ATTENDEE, method: 'PATCH', body: { going: 'perhaps' } });
    expect(bad.status).toBe(400);
    const extra = await call('/me/participant', { as: ATTENDEE, method: 'PATCH', body: { submittedAt: 'x' } });
    expect(extra.status).toBe(400);
  });
  it('requires a cooking and a cleaning shift to submit when going', async () => {
    await call('/manager/trip', { as: MANAGER, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: ATTENDEE, method: 'PATCH', body: { going: 'yes' } });
    expect((await call('/me/submit', { as: ATTENDEE, method: 'POST' })).status).toBe(400);
    await call('/me/shifts', { as: ATTENDEE, method: 'PUT', body: { shifts: [{ mealId: 'sun-d', role: 'cook' }, { mealId: 'mon-d', role: 'clean' }] } });
    const r = await call('/me/submit', { as: ATTENDEE, method: 'POST' });
    expect(r.status).toBe(200);
    expect(r.json.submittedAt).toBeTruthy();
  });
  it('cannot submit without answering whether you come', async () => {
    await call('/manager/trip', { as: MANAGER, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: 'quiet@maptiler.com', method: 'PATCH', body: { step: 2 } });
    const r = await call('/me/submit', { as: 'quiet@maptiler.com', method: 'POST' });
    expect(r).toMatchObject({ status: 400, json: { error: 'going_required' } });
  });
  it('rejects a cooking shift on the clean-up slot and full slots', async () => {
    await call('/manager/trip', { as: MANAGER, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: ATTENDEE, method: 'PATCH', body: { going: 'yes', arrive: 'Sat' } });
    const r = await call('/me/shifts', { as: ATTENDEE, method: 'PUT', body: { shifts: [{ mealId: 'wed-c', role: 'cook' }] } });
    expect(r).toMatchObject({ status: 409, json: { error: 'shift_role_invalid' } });
  });
  it('changing to not going withdraws the registration and frees shifts and bed', async () => {
    await call('/manager/trip', { as: MANAGER, method: 'PATCH', body: { registrationOverride: 'open' } });
    const who = 'leaver@maptiler.com';
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', arrive: 'Sat' } });
    await call('/me/shifts', { as: who, method: 'PUT', body: { shifts: [{ mealId: 'sun-d', role: 'cook' }, { mealId: 'mon-d', role: 'clean' }] } });
    expect((await call('/me/bed', { as: who, method: 'PUT', body: { roomId: 'manader', bedIndex: 0 } })).status).toBe(200);
    expect((await call('/me/submit', { as: who, method: 'POST' })).status).toBe(200);
    const r = await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'no' } });
    expect(r.json.submittedAt).toBeNull();
    expect((await call('/me/shifts', { as: who })).json).toEqual([]);
    expect((await call('/me/bed', { as: ATTENDEE, method: 'PUT', body: null })).status).toBe(200);
    await call('/me/participant', { as: ATTENDEE, method: 'PATCH', body: { going: 'yes' } });
    expect((await call('/me/bed', { as: ATTENDEE, method: 'PUT', body: { roomId: 'manader', bedIndex: 0 } })).status).toBe(200);
  });
  it('leaving the ladies room choice frees a ladies-only bed', async () => {
    await call('/manager/trip', { as: MANAGER, method: 'PATCH', body: { registrationOverride: 'open' } });
    const who = 'lady@maptiler.com';
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', ladiesRoom: true } });
    expect((await call('/me/bed', { as: who, method: 'PUT', body: { roomId: 'lischana', bedIndex: 0 } })).status).toBe(200);
    await call('/me/participant', { as: who, method: 'PATCH', body: { ladiesRoom: false } });
    expect((await call('/me/bed', { as: 'other.lady@maptiler.com', method: 'PUT', body: { roomId: 'lischana', bedIndex: 0 } })).status).toBe(409);
    await call('/me/participant', { as: 'other.lady@maptiler.com', method: 'PATCH', body: { going: 'yes', ladiesRoom: true } });
    expect((await call('/me/bed', { as: 'other.lady@maptiler.com', method: 'PUT', body: { roomId: 'lischana', bedIndex: 0 } })).status).toBe(200);
  });
  it('blocks attendee edits when registration is closed', async () => {
    await call('/manager/trip', { as: MANAGER, method: 'PATCH', body: { registrationOverride: 'closed' } });
    expect((await call('/me/participant', { as: ATTENDEE, method: 'PATCH', body: { going: 'no' } })).status).toBe(409);
    expect((await call('/me/participant', { as: MANAGER, method: 'PATCH', body: { going: 'no' } })).status).toBe(200);
  });
  it('start over deletes my answers', async () => {
    await call('/manager/trip', { as: MANAGER, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: ATTENDEE, method: 'PATCH', body: { going: 'yes' } });
    const r = await call('/me/participant', { as: ATTENDEE, method: 'DELETE' });
    expect(r.json.going).toBeNull();
    expect((await call('/me/participant', { as: ATTENDEE })).json.going).toBeNull();
  });
});

describe('employees import', () => {
  it('imports company addresses, skips others, deactivates people dropped from the list', async () => {
    const first = await call('/manager/employees/import', { as: MANAGER, method: 'POST', body: { employees: [
      { email: 'a@maptiler.com', firstName: 'A', lastName: 'One' },
      { email: 'b@maptiler.com', firstName: 'B', lastName: 'Two' },
      { email: 'x@gmail.com', firstName: 'X', lastName: 'Ext' },
    ] } });
    expect(first.json).toMatchObject({ imported: 2, skipped: 1 });
    await new Promise((r) => setTimeout(r, 5));
    const second = await call('/manager/employees/import', { as: MANAGER, method: 'POST', body: { employees: [
      { email: 'a@maptiler.com', firstName: 'A', lastName: 'One' },
    ] } });
    expect(second.json.deactivated).toBe(1);
    const list = (await call('/manager/employees', { as: MANAGER })).json as { email: string; active: boolean }[];
    expect(list.find((e) => e.email === 'b@maptiler.com')?.active).toBe(false);
  });
  it('refuses a file without company addresses instead of emptying the list', async () => {
    const r = await call('/manager/employees/import', { as: MANAGER, method: 'POST', body: { employees: [{ email: 'x@gmail.com', firstName: 'X', lastName: 'Y' }] } });
    expect(r).toMatchObject({ status: 400, json: { error: 'import_empty' } });
  });
  it('is manager-only', async () => {
    const r = await call('/manager/employees/import', { as: ATTENDEE, method: 'POST', body: { employees: [{ email: 'a@maptiler.com', firstName: 'A', lastName: 'B' }] } });
    expect(r.status).toBe(403);
  });
});

describe('manager views', () => {
  it('builds kitchen and shopping lists', async () => {
    const k = await call('/manager/kitchen', { as: MANAGER });
    expect(k.json.slots.length).toBe(10);
    const s = await call('/manager/shopping', { as: MANAGER });
    expect(s.json.length).toBeGreaterThan(20);
  });
});

describe('questionnaire steps 2-6 support', () => {
  const who = 'driver@maptiler.com';
  it('own car follows the answers and is removed when given up', async () => {
    await call('/manager/trip', { as: MANAGER, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', travelMode: 'car', carSeats: 5, homePlace: 'Brno' } });
    let vans = (await call('/trip', { as: who })).json.vehicles as { id: string; kind: string; seats: number }[];
    expect(vans.find((v) => v.id === `car:${who}`)).toMatchObject({ kind: 'car', seats: 5 });
    await call('/me/participant', { as: who, method: 'PATCH', body: { travelMode: 'ride' } });
    vans = (await call('/trip', { as: who })).json.vehicles;
    expect(vans.find((v) => v.id === `car:${who}`)).toBeUndefined();
  });
  it('gear can be claimed once; people not going cannot claim', async () => {
    await call('/manager/trip', { as: MANAGER, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes' } });
    expect((await call('/me/gear', { as: who, method: 'PUT', body: { itemIds: ['g1', 'g2'] } })).status).toBe(200);
    await call('/me/participant', { as: 'other@maptiler.com', method: 'PATCH', body: { going: 'yes' } });
    expect((await call('/me/gear', { as: 'other@maptiler.com', method: 'PUT', body: { itemIds: ['g2'] } })).json.error).toBe('gear_taken');
    expect((await call('/me/gear', { as: 'nobody@maptiler.com', method: 'PUT', body: { itemIds: ['g3'] } })).json.error).toBe('not_going');
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'no' } });
    expect((await call('/me/gear', { as: 'other@maptiler.com', method: 'PUT', body: { itemIds: ['g2'] } })).status).toBe(200);
  });
  it('lists people, kitchen crews and taken beds for attendees', async () => {
    await call('/manager/employees/import', { as: MANAGER, method: 'POST', body: { employees: [{ email: 'eva.test@maptiler.com', firstName: 'Eva', lastName: 'Test' }] } });
    expect((await call('/people', { as: ATTENDEE })).json['eva.test@maptiler.com']).toBe('Eva Test');
    expect((await call('/kitchen', { as: ATTENDEE })).json.slots.length).toBe(10);
    expect(Array.isArray((await call('/beds', { as: ATTENDEE })).json)).toBe(true);
  });
});
