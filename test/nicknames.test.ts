import { describe, expect, it } from 'vitest';
import { employeesFromSheet } from '../src/lib/employeeSheet';
import { displayNames } from '../worker/services/people';
import { call } from './helpers';

// Obviously made-up people (public repo).
const M = 'manager@maptiler.com';
const ALPHA = 'alpha.tester@maptiler.com';
const REHOR = 'rehor.zkusebni@maptiler.com';
const CHARLIE = 'charlie.sample@maptiler.com';
const DELTA = 'delta.exampleova@maptiler.com';

describe('reading the employee file', () => {
  it('reads Nickname by its header, in any case; a blank cell is no nickname', () => {
    const { rows } = employeesFromSheet([
      ['NAME', 'surname', 'NickName', 'E-mail'],
      ['Alpha', 'Tester', 'Alfi', ALPHA],
      ['Řehoř', 'Zkušební', '', REHOR],
    ]);
    expect(rows).toEqual([
      { email: ALPHA, firstName: 'Alpha', lastName: 'Tester', nickname: 'Alfi' },
      { email: REHOR, firstName: 'Řehoř', lastName: 'Zkušební', nickname: null },
    ]);
  });
  it('still takes files without a Nickname column (nicknames are then left as they are)', () => {
    const { rows } = employeesFromSheet([['Name', 'Surname', 'Email'], ['Alpha', 'Tester', ALPHA]]);
    expect(rows).toEqual([{ email: ALPHA, firstName: 'Alpha', lastName: 'Tester' }]);
    expect('nickname' in rows[0]!).toBe(false);
  });
});

describe('the display name', () => {
  const emp = (email: string, firstName: string, lastName: string, nickname: string | null = null) => ({ email, firstName, lastName, nickname });
  it('is the list nickname, else the own nickname, else the first name, else the email before "@"', () => {
    const names = displayNames(
      [emp(ALPHA, 'Alpha', 'Tester', 'Alfi'), emp(REHOR, 'Řehoř', 'Zkušební'), emp(CHARLIE, 'Charlie', 'Sample')],
      [{ email: ALPHA, nickname: 'Alphie' }, { email: REHOR, nickname: 'Řehořek' }, { email: 'guest.person@maptiler.com', nickname: null }],
    );
    expect(names.get(ALPHA)).toBe('Alfi');
    expect(names.get(REHOR)).toBe('Řehořek');
    expect(names.get(CHARLIE)).toBe('Charlie');
    expect(names.get('guest.person@maptiler.com')).toBe('guest.person');
  });
  it('stays unique: the same name gets the surname\'s initial, then a number', () => {
    const names = displayNames([
      emp('t1@example.com', 'Testa', 'Pokusná'), emp('t2@example.com', 'Testa', 'Zkoušková'),
      emp('t3@example.com', 'Testa', 'Pokusnější'), emp('t4@example.com', 'Echo', '', 'testa'),
    ], []);
    expect([...names.values()].sort()).toEqual(['Testa Z.', 'Testa P.', 'Testa P. 2', 'testa'].sort());
    expect(new Set([...names.values()].map((n) => n.toLowerCase())).size).toBe(4);
  });
});

describe('the employee import', () => {
  const imp = (employees: object[]) => call('/manager/employees/import', { as: M, method: 'POST', body: { employees } });
  const list = async () => (await call('/manager/employees', { as: M })).json as { email: string; nickname: string | null }[];
  const nick = async (email: string) => (await list()).find((e) => e.email === email)?.nickname;

  it('sets nicknames, updates them on re-import, keeps them for a file without the column, clears them for a blank', async () => {
    expect((await imp([{ email: ALPHA, firstName: 'Alpha', lastName: 'Tester', nickname: 'Alfi' }, { email: REHOR, firstName: 'Řehoř', lastName: 'Zkušební', nickname: 'Řeďa' }])).status).toBe(200);
    expect(await nick(ALPHA)).toBe('Alfi');
    await imp([{ email: ALPHA, firstName: 'Alpha', lastName: 'Tester', nickname: 'Alfik' }, { email: REHOR, firstName: 'Řehoř', lastName: 'Zkušební', nickname: 'Řeďa' }]);
    expect(await nick(ALPHA)).toBe('Alfik');
    await imp([{ email: ALPHA, firstName: 'Alpha', lastName: 'Tester' }, { email: REHOR, firstName: 'Řehoř', lastName: 'Zkušební' }]);
    expect(await nick(ALPHA)).toBe('Alfik');
    await imp([{ email: ALPHA, firstName: 'Alpha', lastName: 'Tester', nickname: null }, { email: REHOR, firstName: 'Řehoř', lastName: 'Zkušební', nickname: 'Řeďa' }]);
    expect(await nick(ALPHA)).toBeNull();
  });
});

describe('nicknames come from the employee file only', () => {
  it('there is no route to edit one; re-importing the file is how they change', async () => {
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [{ email: CHARLIE, firstName: 'Charlie', lastName: 'Sample', nickname: 'Charli' }] } });
    expect((await call(`/manager/employees/${CHARLIE}`, { as: M, method: 'PATCH', body: { nickname: 'Charlo' } })).status).toBe(404);
    expect((await call('/me', { as: CHARLIE })).json).toMatchObject({ name: 'Charli', listNickname: true });
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [{ email: CHARLIE, firstName: 'Charlie', lastName: 'Sample', nickname: 'Charlo' }] } });
    expect((await call('/me', { as: CHARLIE })).json).toMatchObject({ name: 'Charlo', listNickname: true });
  });
});

describe('the people pickers offer everyone invited', () => {
  it('/invited: person ids of the active employee list, no emails', async () => {
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [
      { email: ALPHA, firstName: 'Alpha', lastName: 'Tester', nickname: 'Alfi' }, { email: REHOR, firstName: 'Řehoř', lastName: 'Zkušební', nickname: 'Řeďa' },
    ] } });
    const invited = (await call('/invited', { as: ALPHA })).json as string[];
    const people = (await call('/people', { as: ALPHA })).json as Record<string, string>;
    expect(invited.map((p) => people[p]).sort()).toEqual(['Alfi', 'Řeďa']); // the import above made the others inactive
    expect(JSON.stringify(invited)).not.toContain('@');
  });
});

describe('attendees never get their colleagues\' emails or surnames', () => {
  it('in any answer: people, kitchen, beds, holds, trip, wishes, ride, groups', async () => {
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [
      { email: ALPHA, firstName: 'Alpha', lastName: 'Tester', nickname: 'Alfi' },
      { email: REHOR, firstName: 'Řehoř', lastName: 'Zkušební', nickname: 'Řeďa' },
      { email: DELTA, firstName: 'Delta', lastName: 'Exampleová', nickname: 'Delti' },
    ] } });
    // Řehoř and Delta register with a bed, shifts, gear and an own car; Alpha wishes Delta as roommate and Řehoř as ride mate.
    for (const [who, room, meal] of [[REHOR, 'uors', 'sun-d'], [DELTA, 'manader', 'mon-d']] as const) {
      await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', travelMode: 'car', carSeats: 4, homePlace: 'Brno', ladiesRoom: false } });
      await call('/me/shifts', { as: who, method: 'PUT', body: { shifts: [{ mealId: meal, role: 'chef' }, { mealId: 'tue-d', role: 'clean' }] } });
      await call('/meals/' + meal + '/menu', { as: who, method: 'PUT', body: { menu: 'Soup' } });
      await call('/me/bed', { as: who, method: 'PUT', body: { roomId: room, bedIndex: 0 } });
    }
    await call('/me/gear', { as: REHOR, method: 'PUT', body: { itemIds: ['g2'] } });
    await call('/me/participant', { as: ALPHA, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', travelMode: 'ride', ladiesRoom: false } });
    await call('/me/bed', { as: REHOR, method: 'PUT', body: { roomId: 'uors', bedIndex: 0 } });
    await call('/me/roommates', { as: REHOR, method: 'PUT', body: { people: [ALPHA] } }); // holds a bed for Alpha
    const people = (await call('/people', { as: ALPHA })).json as Record<string, string>;
    const id = (name: string) => Object.keys(people).find((k) => people[k] === name)!;
    expect((await call('/me/roommates', { as: ALPHA, method: 'PUT', body: { people: [id('Delti')] } })).json).toEqual({ people: [id('Delti')] });
    expect((await call('/me/ridemates', { as: ALPHA, method: 'PUT', body: { people: [id('Řeďa'), 'Someone typed'] } })).json).toEqual({ people: [id('Řeďa'), 'Someone typed'] });
    await call('/manager/seats', { as: M, method: 'PUT', body: { direction: 'to', email: ALPHA, vehicleId: `car:${REHOR}`, seatIndex: 1 } });

    const others = [REHOR, DELTA, 'zkušebn', 'exampleov', 'rehor.', 'delta.', '@maptiler'];
    for (const path of ['/people', '/kitchen', '/beds', '/bed-holds', '/trip', '/me/roommates', '/me/ridemates', '/me/ride', '/start-groups', '/travel-groups', '/me', '/me/shifts']) {
      const r = await call(path, { as: ALPHA });
      expect([path, r.status]).toEqual([path, 200]);
      const text = JSON.stringify(r.json).toLowerCase().replaceAll(ALPHA, '<me>');
      for (const bit of others) expect([path, bit, text.includes(bit.toLowerCase())]).toEqual([path, bit, false]);
    }
    // What the answers carry instead: ids and names.
    expect(Object.values(people)).toEqual(expect.arrayContaining(['Alfi', 'Řeďa', 'Delti']));
    const ride = (await call('/me/ride', { as: ALPHA })).json;
    expect(ride.to).toMatchObject({ kind: 'car', name: 'Řeďa', driver: 'Řeďa' });
    const holds = (await call('/bed-holds', { as: ALPHA })).json as { forPerson: string; byPerson: string }[];
    expect(holds).toContainEqual(expect.objectContaining({ forPerson: id('Alfi'), byPerson: id('Řeďa') }));
    expect((await call('/me', { as: ALPHA })).json).toMatchObject({ email: ALPHA, name: 'Alfi', id: id('Alfi'), listNickname: true });
  });
});

describe('emails: managers on the Attendees page only', () => {
  it('the managers\' attendee list carries emails (403 for attendees); the attendees\' people answers carry none', async () => {
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [{ email: ALPHA, firstName: 'Alpha', lastName: 'Tester', nickname: 'Alfi' }, { email: REHOR, firstName: 'Řehoř', lastName: 'Zkušební', nickname: 'Řeďa' }] } });
    for (const who of [ALPHA, REHOR]) await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes' } });
    const rows = (await call('/manager/attendees', { as: M })).json as { email: string; name: string }[];
    expect(rows).toEqual(expect.arrayContaining([expect.objectContaining({ email: ALPHA, name: 'Alfi' }), expect.objectContaining({ email: REHOR, name: 'Řeďa' })]));
    expect((await call('/manager/attendees', { as: ALPHA })).status).toBe(403);
    for (const path of ['/people', '/kitchen', '/beds', '/bed-holds', '/me/roommates', '/me/ridemates']) {
      expect([path, JSON.stringify((await call(path, { as: ALPHA })).json).includes('@')]).toEqual([path, false]);
    }
  });
});

describe('people see who chose them', () => {
  it('/me/wished-by: the colleagues who picked me as a roommate or travel companion, as person ids', async () => {
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [
      { email: ALPHA, firstName: 'Alpha', lastName: 'Tester', nickname: 'Alfi' }, { email: REHOR, firstName: 'Řehoř', lastName: 'Zkušební', nickname: 'Řeďa' },
      { email: DELTA, firstName: 'Delta', lastName: 'Exampleová', nickname: 'Delti' },
    ] } });
    const people = (await call('/people', { as: REHOR })).json as Record<string, string>;
    const id = (name: string) => Object.keys(people).find((k) => people[k] === name)!;
    await call('/me/participant', { as: REHOR, method: 'PATCH', body: { going: 'yes' } });
    await call('/me/roommates', { as: REHOR, method: 'PUT', body: { people: [id('Alfi')] } });
    await call('/me/ridemates', { as: DELTA, method: 'PUT', body: { people: [id('Alfi')] } });
    const r = await call('/me/wished-by', { as: ALPHA });
    expect(r.json).toEqual({ roommates: [id('Řeďa')], ride: [id('Delti')] });
    expect(JSON.stringify(r.json)).not.toContain('@');
    expect((await call('/me/wished-by', { as: CHARLIE })).json).toEqual({ roommates: [], ride: [] }); // nobody picked Charlie
  });
});
