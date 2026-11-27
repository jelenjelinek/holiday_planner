import { describe, expect, it } from 'vitest';
import { attendeeStatus, buildAttendees } from '../worker/services/attendees';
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

  it('sorts by surname in Czech order (Č after C, Ch after H), then first name', () => {
    const rows = buildAttendees(people, employees, [], [], []);
    expect(rows.map((r) => r.lastName || r.nickname)).toEqual(['Cvičný', 'Čtvrtý', 'Dudlík', 'Hrubopis', 'Hrubopis', 'Chobotnice']);
    expect(rows.filter((r) => r.lastName === 'Hrubopis').map((r) => r.firstName)).toEqual(['Test A', 'Test B']);
  });

  it('sorts someone without a surname by the first name the row shows', () => {
    const rows = buildAttendees([{ ...base, email: 'zz@example.com' }, { ...base, email: 'c@example.com' }],
      [{ email: 'zz@example.com', firstName: 'Bobek', lastName: '', active: true }, employees[0]!], [], [], []);
    expect(rows.map((r) => r.email)).toEqual(['zz@example.com', 'c@example.com']); // Bobek before Cvičný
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

  it('counts the same statuses as the Overview page', async () => {
    await call('/manager/trip', { as: 'manager@maptiler.com', method: 'PATCH', body: { registrationOverride: 'open' } });
    // A "not going" answer can be submitted; it counts as not going everywhere, not as registered.
    await call('/me/participant', { as: 'nope.person@maptiler.com', method: 'PATCH', body: { going: 'no' } });
    expect((await call('/me/submit', { as: 'nope.person@maptiler.com', method: 'POST' })).status).toBe(200);
    const rows = (await call('/manager/attendees', { as: 'manager@maptiler.com' })).json as { status: string }[];
    const o = (await call('/manager/overview', { as: 'manager@maptiler.com' })).json;
    const n = (s: string) => rows.filter((r) => r.status === s).length;
    expect({ registered: o.registered, inProgress: o.inProgress, notGoing: o.notGoing }).toEqual({ registered: n('registered'), inProgress: n('inProgress'), notGoing: n('notGoing') });
    expect(rows.find((r) => (r as { email?: string }).email === 'nope.person@maptiler.com')).toMatchObject({ status: 'notGoing' });
  });
});
