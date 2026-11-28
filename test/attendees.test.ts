import { describe, expect, it } from 'vitest';
import { attendeeStatus, buildAttendees } from '../worker/services/attendees';
import { inviteStatus } from '../shared/constants';
import { displayNames } from '../worker/services/people';
import { call } from './helpers';

const base = { nickname: null, going: 'yes', submittedAt: '2026-12-01T10:00:00Z', arrive: 'Sat', depart: 'Wed', homePlace: 'Brno', travelMode: 'ride', carSeats: null, vanDriver: false, diet: [], allergy: '' };

describe('attendee status', () => {
  it('is registered only when submitted while going', () => {
    expect(attendeeStatus({ going: 'yes', submittedAt: '2026-12-01' })).toBe('registered');
    expect(attendeeStatus({ going: 'yes', submittedAt: null })).toBe('inProgress');
    expect(attendeeStatus({ going: null, submittedAt: null })).toBe('inProgress');
    expect(attendeeStatus({ going: 'maybe', submittedAt: '2026-12-01' })).toBe('inProgress');
    expect(attendeeStatus({ going: 'no', submittedAt: '2026-12-01' })).toBe('notGoing');
  });
  it('has three invitation statuses: not started or half-filled is still invited', () => {
    expect(inviteStatus(undefined)).toBe('invited');
    expect(inviteStatus({ going: 'yes', submittedAt: null })).toBe('invited');
    expect(inviteStatus({ going: 'maybe', submittedAt: '2026-12-01' })).toBe('invited');
    expect(inviteStatus({ going: 'yes', submittedAt: '2026-12-01' })).toBe('going');
    expect(inviteStatus({ going: 'no', submittedAt: null })).toBe('notGoing');
  });
});

describe('attendee list', () => {
  // Obviously made-up names (public repo); the initials cover C, Č, H and Ch.
  const employees = [
    { email: 'c@example.com', firstName: 'Test', lastName: 'Cvičný', active: true },
    { email: 'cz@example.com', firstName: 'Test', lastName: 'Čtvrtý', active: true },
    { email: 'h@example.com', firstName: 'Test B', lastName: 'Hrubopis', active: true },
    { email: 'ch@example.com', firstName: 'Test', lastName: 'Chobotnice', active: true },
    { email: 'h2@example.com', firstName: 'Test A', lastName: 'Hrubopis', active: true },
  ];
  const people = [...employees.map((e) => ({ ...base, email: e.email })), { ...base, email: 'guest@example.com', nickname: 'Dudlík', submittedAt: null }];

  it('sorts by the name everyone sees, in Czech order (Č after C, Ch after H)', () => {
    const withNicks = employees.map((e, i) => ({ ...e, nickname: ['Cvičňák', 'Čtvrťák', 'Hroch Test', 'Chobotnice Test', null][i]! }));
    const names = displayNames(withNicks, people);
    const rows = buildAttendees(people, employees, [], [], [], (e) => names.get(e)!);
    expect(rows.map((r) => r.name)).toEqual(['Cvičňák', 'Čtvrťák', 'Dudlík', 'Hroch Test', 'Chobotnice Test', 'Test A']);
  });

  it('marks people not on the invite list, or removed from it, and fills in shifts and room', () => {
    const rows = buildAttendees([...people, { ...base, email: 'gone@example.com' }],
      [...employees, { email: 'gone@example.com', firstName: 'Test', lastName: 'Odešlý', active: false }],
      [{ email: 'c@example.com', role: 'chef' }, { email: 'c@example.com', role: 'clean' }, { email: 'h@example.com', role: 'cook' }],
      [{ email: 'c@example.com', roomId: 'arina' }], [{ id: 'arina', name: 'Arina' }]);
    expect(rows.find((r) => r.email === 'c@example.com')).toMatchObject({ invited: true, chef: true, cook: true, clean: true, room: 'Arina', status: 'registered' });
    expect(rows.find((r) => r.email === 'h@example.com')).toMatchObject({ chef: false, cook: true, clean: false, room: null });
    expect(rows.find((r) => r.email === 'guest@example.com')).toMatchObject({ invited: false, nickname: 'Dudlík', status: 'inProgress' });
    expect(rows.find((r) => r.email === 'gone@example.com')).toMatchObject({ invited: false, lastName: 'Odešlý' });
  });
});

describe('GET /manager/attendees', () => {
  it('lists people who started registering, for managers only', async () => {
    await call('/manager/trip', { as: 'manager@maptiler.com', method: 'PATCH', body: { registrationOverride: 'open' } });
    const saved = await call('/me/participant', { as: 'list.person@maptiler.com', method: 'PATCH', body: { going: 'yes', nickname: 'Listy', activities: ['ski', 'walk'], skipassDays: 2 } });
    expect(saved.status).toBe(200);
    expect((await call('/manager/attendees', { as: 'list.person@maptiler.com' })).status).toBe(403);
    const { status, json } = await call('/manager/attendees', { as: 'manager@maptiler.com' });
    expect(status).toBe(200);
    expect(json.find((r: { email: string }) => r.email === 'list.person@maptiler.com')).toMatchObject({ nickname: 'Listy', status: 'inProgress', invited: false, going: 'yes', activities: ['ski', 'walk'], skipassDays: 2 });
  });

  it('Invitations and Overview use the same three statuses: invited, going, not going', async () => {
    const M = 'manager@maptiler.com';
    const list = ['inv.none@maptiler.com', 'inv.half@maptiler.com', 'inv.going@maptiler.com', 'inv.nope@maptiler.com'];
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: list.map((email, i) => ({ email, firstName: `Inv${i}`, lastName: 'Example' })) } });
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: 'inv.half@maptiler.com', method: 'PATCH', body: { going: 'yes' } }); // half-filled: still invited
    await call('/me/participant', { as: 'inv.going@maptiler.com', method: 'PATCH', body: { going: 'yes' } });
    await call('/me/shifts', { as: 'inv.going@maptiler.com', method: 'PUT', body: { shifts: [{ mealId: 'sun-d', role: 'cook' }, { mealId: 'tue-d', role: 'clean' }] } });
    expect((await call('/me/submit', { as: 'inv.going@maptiler.com', method: 'POST' })).status).toBe(200);
    // A "not going" answer can be submitted; it counts as not going, never as going.
    await call('/me/participant', { as: 'inv.nope@maptiler.com', method: 'PATCH', body: { going: 'no' } });
    expect((await call('/me/submit', { as: 'inv.nope@maptiler.com', method: 'POST' })).status).toBe(200);

    const rows = (await call('/manager/employees', { as: M })).json as { email: string; status: string; onList: boolean; active: boolean }[];
    expect(Object.fromEntries(rows.filter((r) => r.onList).map((r) => [r.email, r.status]))).toEqual({
      'inv.none@maptiler.com': 'invited', 'inv.half@maptiler.com': 'invited', 'inv.going@maptiler.com': 'going', 'inv.nope@maptiler.com': 'notGoing',
    });
    // People who answered without being on the list (earlier tests here) are listed too, and counted.
    expect(rows.some((r) => !r.onList && r.email === 'list.person@maptiler.com')).toBe(true);
    const o = (await call('/manager/overview', { as: M })).json;
    const n = (s: string) => rows.filter((r) => r.active && r.status === s).length;
    expect({ invited: o.invited, going: o.going, notGoing: o.notGoing }).toEqual({ invited: n('invited'), going: n('going'), notGoing: n('notGoing') });
    expect(o).not.toHaveProperty('inProgress');
  });
});
