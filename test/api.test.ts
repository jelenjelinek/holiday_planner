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
