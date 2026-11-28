import { describe, expect, it } from 'vitest';
import { roomPeople } from '../src/lib/roomPeople';
import type { BedHold, BedTaken } from '../shared/types';
import { call } from './helpers';

const M = 'manager@maptiler.com';

describe('My trip: who is in my room', () => {
  it('lists the others by bed and the beds still held, never a colleague twice', () => {
    const beds: BedTaken[] = [{ roomId: 'r', bedIndex: 0, person: 'me' }, { roomId: 'r', bedIndex: 2, person: 'b' }, { roomId: 'r', bedIndex: 1, person: 'a' }, { roomId: 'x', bedIndex: 0, person: 'c' }];
    const holds: BedHold[] = [{ roomId: 'r', bedIndex: 3, forPerson: 'd', byPerson: 'me' }, { roomId: 'r', bedIndex: 4, forPerson: 'a', byPerson: 'me' }];
    expect(roomPeople(beds, holds, 'r', 'me')).toEqual({ mates: ['a', 'b'], held: ['d'] });
  });

  it('a held colleague who registers and takes the bed shows as a room mate, named like me, and the hold is gone', async () => {
    const me = 'room.holder@maptiler.com', mate = 'room.mate@maptiler.com';
    // Both are on the employee list (the roommate picker offers only invited colleagues).
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [
      { email: me, firstName: 'Holder', lastName: 'Example', nickname: 'Holdy' }, { email: mate, firstName: 'Mate', lastName: 'Example', nickname: 'Matty' }] } });
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: me, method: 'PATCH', body: { going: 'yes', ladiesRoom: false } });
    await call('/me/bed', { as: me, method: 'PUT', body: { roomId: 'uors', bedIndex: 0 } });
    const view = async () => {
      const [beds, holds, self] = await Promise.all([call('/beds', { as: me }), call('/bed-holds', { as: me }), call('/me', { as: me })]);
      return roomPeople(beds.json, holds.json, 'uors', self.json.id);
    };
    const mateId = (await call('/me', { as: mate })).json.id as string;
    await call('/me/roommates', { as: me, method: 'PUT', body: { people: [mateId] } });
    expect(await view()).toEqual({ mates: [], held: [mateId] });

    // The colleague registers and takes the held bed.
    const hold = ((await call('/bed-holds', { as: mate })).json as BedHold[]).find((h) => h.forPerson === mateId)!;
    await call('/me/participant', { as: mate, method: 'PATCH', body: { going: 'yes', ladiesRoom: false } });
    expect((await call('/me/bed', { as: mate, method: 'PUT', body: { roomId: hold.roomId, bedIndex: hold.bedIndex } })).status).toBe(200);
    expect(await view()).toEqual({ mates: [mateId], held: [] });
    // Their name comes from the same list as mine, the name they see for themselves.
    const people = (await call('/people', { as: me })).json as Record<string, string>;
    expect(people[mateId]).toBe('Matty');
    expect((await call('/me', { as: mate })).json.name).toBe('Matty');
    expect(people[(await call('/me', { as: me })).json.id]).toBe('Holdy');
  });
});
