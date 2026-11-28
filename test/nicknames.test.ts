import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { employeesFromSheet } from '../src/lib/employeeSheet';
import { displayNames } from '../worker/services/people';
import { call } from './helpers';

// Obviously made-up people (public repo).
const M = 'manager@maptiler.com';
const ANNA = 'anna.fiktivni@maptiler.com';
const BEDA = 'beda.vymysleny@maptiler.com';
const CYRIL = 'cyril.smysleny@maptiler.com';
const DANA = 'dana.nahodna@maptiler.com';

describe('reading the employee file', () => {
  it('reads Nickname by its header, in any case; a blank cell is no nickname', () => {
    const { rows } = employeesFromSheet([
      ['NAME', 'surname', 'NickName', 'E-mail'],
      ['Anna', 'Fiktivní', 'Ája', ANNA],
      ['Běda', 'Vymyšlený', '', BEDA],
    ]);
    expect(rows).toEqual([
      { email: ANNA, firstName: 'Anna', lastName: 'Fiktivní', nickname: 'Ája' },
      { email: BEDA, firstName: 'Běda', lastName: 'Vymyšlený', nickname: null },
    ]);
  });
  it('still takes files without a Nickname column (nicknames are then left as they are)', () => {
    const { rows } = employeesFromSheet([['Name', 'Surname', 'Email'], ['Anna', 'Fiktivní', ANNA]]);
    expect(rows).toEqual([{ email: ANNA, firstName: 'Anna', lastName: 'Fiktivní' }]);
    expect('nickname' in rows[0]!).toBe(false);
  });
});

describe('the display name', () => {
  const emp = (email: string, firstName: string, lastName: string, nickname: string | null = null) => ({ email, firstName, lastName, nickname });
  it('is the list nickname, else the own nickname, else the first name, else the email before "@"', () => {
    const names = displayNames(
      [emp(ANNA, 'Anna', 'Fiktivní', 'Ája'), emp(BEDA, 'Běda', 'Vymyšlený'), emp(CYRIL, 'Cyril', 'Smyšlený')],
      [{ email: ANNA, nickname: 'Annie' }, { email: BEDA, nickname: 'Bedřich' }, { email: 'guest.person@maptiler.com', nickname: null }],
    );
    expect(names.get(ANNA)).toBe('Ája');
    expect(names.get(BEDA)).toBe('Bedřich');
    expect(names.get(CYRIL)).toBe('Cyril');
    expect(names.get('guest.person@maptiler.com')).toBe('guest.person');
  });
  it('stays unique: the same name gets the surname\'s initial, then a number', () => {
    const names = displayNames([
      emp('t1@example.com', 'Tom', 'Novák'), emp('t2@example.com', 'Tom', 'Dvořák'),
      emp('t3@example.com', 'Tom', 'Nováček'), emp('t4@example.com', 'Eva', '', 'tom'),
    ], []);
    expect([...names.values()].sort()).toEqual(['Tom D.', 'Tom N.', 'Tom N. 2', 'tom'].sort());
    expect(new Set([...names.values()].map((n) => n.toLowerCase())).size).toBe(4);
  });
});

describe('the employee import', () => {
  const imp = (employees: object[]) => call('/manager/employees/import', { as: M, method: 'POST', body: { employees } });
  const list = async () => (await call('/manager/employees', { as: M })).json as { email: string; nickname: string | null }[];
  const nick = async (email: string) => (await list()).find((e) => e.email === email)?.nickname;

  it('sets nicknames, updates them on re-import, keeps them for a file without the column, clears them for a blank', async () => {
    expect((await imp([{ email: ANNA, firstName: 'Anna', lastName: 'Fiktivní', nickname: 'Ája' }, { email: BEDA, firstName: 'Běda', lastName: 'Vymyšlený', nickname: 'Béďa' }])).status).toBe(200);
    expect(await nick(ANNA)).toBe('Ája');
    await imp([{ email: ANNA, firstName: 'Anna', lastName: 'Fiktivní', nickname: 'Anča' }, { email: BEDA, firstName: 'Běda', lastName: 'Vymyšlený', nickname: 'Béďa' }]);
    expect(await nick(ANNA)).toBe('Anča');
    await imp([{ email: ANNA, firstName: 'Anna', lastName: 'Fiktivní' }, { email: BEDA, firstName: 'Běda', lastName: 'Vymyšlený' }]);
    expect(await nick(ANNA)).toBe('Anča');
    await imp([{ email: ANNA, firstName: 'Anna', lastName: 'Fiktivní', nickname: null }, { email: BEDA, firstName: 'Běda', lastName: 'Vymyšlený', nickname: 'Béďa' }]);
    expect(await nick(ANNA)).toBeNull();
  });
});

describe('a manager corrects a nickname', () => {
  it('managers only, audited; the new nickname is the name everyone sees', async () => {
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [{ email: CYRIL, firstName: 'Cyril', lastName: 'Smyšlený', nickname: 'Cyda' }] } });
    expect((await call(`/manager/employees/${CYRIL}`, { as: ANNA, method: 'PATCH', body: { nickname: 'X' } })).status).toBe(403);
    expect((await call(`/manager/employees/${CYRIL}`, { as: M, method: 'PATCH', body: { nickname: 'x'.repeat(61) } })).json.error).toBe('nickname_invalid');
    expect((await call('/manager/employees/nobody@maptiler.com', { as: M, method: 'PATCH', body: { nickname: 'X' } })).status).toBe(404);
    expect(await call(`/manager/employees/${CYRIL}`, { as: M, method: 'PATCH', body: { nickname: 'Cyrda' } })).toMatchObject({ status: 200, json: { nickname: 'Cyrda' } });
    expect((await call('/me', { as: CYRIL })).json).toMatchObject({ name: 'Cyrda', listNickname: true });
    expect(Object.values((await call('/people', { as: ANNA })).json)).toContain('Cyrda');
    const log = await env.DB.prepare("SELECT actor, entity_id AS who, data FROM audit_log WHERE action = 'employee.nickname' ORDER BY id DESC LIMIT 1").first<{ actor: string; who: string; data: string }>();
    expect(log).toMatchObject({ actor: M, who: CYRIL });
    // Cleared: back to the first name.
    await call(`/manager/employees/${CYRIL}`, { as: M, method: 'PATCH', body: { nickname: '' } });
    expect((await call('/me', { as: CYRIL })).json).toMatchObject({ name: 'Cyril', listNickname: false });
  });
});

describe('attendees never get their colleagues\' emails or surnames', () => {
  it('in any answer: people, kitchen, beds, holds, trip, wishes, ride, groups', async () => {
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [
      { email: ANNA, firstName: 'Anna', lastName: 'Fiktivní', nickname: 'Ája' },
      { email: BEDA, firstName: 'Běda', lastName: 'Vymyšlený', nickname: 'Béďa' },
      { email: DANA, firstName: 'Dana', lastName: 'Náhodná', nickname: 'Danka' },
    ] } });
    // Běda and Dana register with a bed, shifts, gear and an own car; Anna wishes Dana as roommate and Běda as ride mate.
    for (const [who, room, meal] of [[BEDA, 'uors', 'sun-d'], [DANA, 'manader', 'mon-d']] as const) {
      await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', travelMode: 'car', carSeats: 4, homePlace: 'Brno', ladiesRoom: false } });
      await call('/me/shifts', { as: who, method: 'PUT', body: { shifts: [{ mealId: meal, role: 'chef' }, { mealId: 'tue-d', role: 'clean' }] } });
      await call('/meals/' + meal + '/menu', { as: who, method: 'PUT', body: { menu: 'Soup' } });
      await call('/me/bed', { as: who, method: 'PUT', body: { roomId: room, bedIndex: 0 } });
    }
    await call('/me/gear', { as: BEDA, method: 'PUT', body: { itemIds: ['g2'] } });
    await call('/me/participant', { as: ANNA, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', travelMode: 'ride', ladiesRoom: false } });
    await call('/me/bed', { as: BEDA, method: 'PUT', body: { roomId: 'uors', bedIndex: 0 } });
    await call('/me/roommates', { as: BEDA, method: 'PUT', body: { people: [ANNA] } }); // holds a bed for Anna
    const people = (await call('/people', { as: ANNA })).json as Record<string, string>;
    const id = (name: string) => Object.keys(people).find((k) => people[k] === name)!;
    expect((await call('/me/roommates', { as: ANNA, method: 'PUT', body: { people: [id('Danka')] } })).json).toEqual({ people: [id('Danka')] });
    expect((await call('/me/ridemates', { as: ANNA, method: 'PUT', body: { people: [id('Béďa'), 'Someone typed'] } })).json).toEqual({ people: [id('Béďa'), 'Someone typed'] });
    await call('/manager/seats', { as: M, method: 'PUT', body: { direction: 'to', email: ANNA, vehicleId: `car:${BEDA}`, seatIndex: 1 } });

    const others = [BEDA, DANA, 'fiktivn', 'vymyšl', 'náhodn', 'beda.', 'dana.', '@maptiler'];
    for (const path of ['/people', '/kitchen', '/beds', '/bed-holds', '/trip', '/me/roommates', '/me/ridemates', '/me/ride', '/start-groups', '/travel-groups', '/me', '/me/shifts']) {
      const r = await call(path, { as: ANNA });
      expect([path, r.status]).toEqual([path, 200]);
      const text = JSON.stringify(r.json).toLowerCase().replaceAll(ANNA, '<me>');
      for (const bit of others) expect([path, bit, text.includes(bit.toLowerCase())]).toEqual([path, bit, false]);
    }
    // What the answers carry instead: ids and names.
    expect(Object.values(people)).toEqual(expect.arrayContaining(['Ája', 'Béďa', 'Danka']));
    const ride = (await call('/me/ride', { as: ANNA })).json;
    expect(ride.to).toMatchObject({ kind: 'car', name: 'Béďa', driver: 'Béďa' });
    const holds = (await call('/bed-holds', { as: ANNA })).json as { forPerson: string; byPerson: string }[];
    expect(holds).toContainEqual(expect.objectContaining({ forPerson: id('Ája'), byPerson: id('Béďa') }));
    expect((await call('/me', { as: ANNA })).json).toMatchObject({ email: ANNA, name: 'Ája', id: id('Ája'), listNickname: true });
  });
});

describe('emails: managers on the Attendees page only', () => {
  it('the managers\' attendee list carries emails (403 for attendees); the attendees\' people answers carry none', async () => {
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [{ email: ANNA, firstName: 'Anna', lastName: 'Fiktivní', nickname: 'Ája' }, { email: BEDA, firstName: 'Běda', lastName: 'Vymyšlený', nickname: 'Béďa' }] } });
    for (const who of [ANNA, BEDA]) await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes' } });
    const rows = (await call('/manager/attendees', { as: M })).json as { email: string; name: string }[];
    expect(rows).toEqual(expect.arrayContaining([expect.objectContaining({ email: ANNA, name: 'Ája' }), expect.objectContaining({ email: BEDA, name: 'Béďa' })]));
    expect((await call('/manager/attendees', { as: ANNA })).status).toBe(403);
    for (const path of ['/people', '/kitchen', '/beds', '/bed-holds', '/me/roommates', '/me/ridemates']) {
      expect([path, JSON.stringify((await call(path, { as: ANNA })).json).includes('@')]).toEqual([path, false]);
    }
  });
});
