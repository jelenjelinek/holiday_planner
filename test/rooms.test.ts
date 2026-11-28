import { describe, expect, it } from 'vitest';
import { fitsRoom, roomKind, roomSleep } from '../shared/rooms';
import { bedHolds } from '../worker/services/beds';
import { call } from './helpers';

const M = 'manager@maptiler.com';

describe('snorers and non-snorers sleep apart', () => {
  it('a room takes the kind of its first sleeper; an empty room fits anyone', () => {
    const snores = (e: string) => e.startsWith('z');
    const sleep = roomSleep([{ roomId: 'a', email: 'z1' }, { roomId: 'b', email: 'q1' }, { roomId: 'c', email: 'z2' }, { roomId: 'c', email: 'q2' }], snores);
    expect([roomKind(sleep.a), roomKind(sleep.b), roomKind(sleep.c), roomKind(sleep.d)]).toEqual(['snoring', 'quiet', 'mixed', null]);
    expect([fitsRoom(sleep.a, true), fitsRoom(sleep.a, false), fitsRoom(sleep.b, false), fitsRoom(sleep.b, true), fitsRoom(sleep.d, true)]).toEqual([true, false, true, false, true]);
    // Leaving myself out: alone in my room, I can move to another bed there whatever I answer.
    expect(roomSleep([{ roomId: 'a', email: 'z1' }], snores, 'z1').a).toBeUndefined();
  });

  it('holds a bed only for a wished colleague who fits the room (someone without answers yet fits)', () => {
    const rooms = [{ id: 'r', beds: 4, extraBeds: 0, ladiesOnly: false }];
    const beds = [{ roomId: 'r', bedIndex: 0, email: 'me@example.com' }];
    const wishes = ['quiet@example.com', 'snorer@example.com', 'new@example.com'].map((wishEmail) => ({ email: 'me@example.com', wishEmail }));
    const people = [{ email: 'me@example.com', going: 'yes', ladiesRoom: null, snores: true }, { email: 'quiet@example.com', going: 'yes', ladiesRoom: null, snores: false }, { email: 'snorer@example.com', going: 'yes', ladiesRoom: null, snores: true }];
    expect(bedHolds(rooms, beds, wishes, people).map((h) => h.forEmail)).toEqual(['snorer@example.com', 'new@example.com']);
  });

  it('the API refuses a bed in a room of the other kind (snore_mismatch) and reports the kinds without names', async () => {
    const snorer = 'snore.first@maptiler.com', quiet = 'quiet.second@maptiler.com';
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: snorer, method: 'PATCH', body: { going: 'yes', snores: true } });
    await call('/me/participant', { as: quiet, method: 'PATCH', body: { going: 'yes', snores: false } });
    expect((await call('/me/bed', { as: snorer, method: 'PUT', body: { roomId: 'uors', bedIndex: 0 } })).status).toBe(200);
    expect((await call('/room-sleep', { as: quiet })).json.uors).toEqual({ snore: 1, quiet: 0 });
    expect(await call('/me/bed', { as: quiet, method: 'PUT', body: { roomId: 'uors', bedIndex: 1 } })).toMatchObject({ status: 409, json: { error: 'snore_mismatch' } });
    // Answering "I snore" opens the room to them.
    await call('/me/participant', { as: quiet, method: 'PATCH', body: { snores: true } });
    expect((await call('/me/bed', { as: quiet, method: 'PUT', body: { roomId: 'uors', bedIndex: 1 } })).status).toBe(200);
  });
});
