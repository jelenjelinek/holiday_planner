import { describe, expect, it } from 'vitest';
import { bedHolds } from '../worker/services/beds';
import { call } from './helpers';

const M = 'manager@maptiler.com';
const open = () => call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
const answer = (as: string, body: object) => call('/me/participant', { as, method: 'PATCH', body: { going: 'yes', ...body } });
const takeBed = (as: string, roomId: string, bedIndex: number) => call('/me/bed', { as, method: 'PUT', body: { roomId, bedIndex } });

describe('ladies-only rooms (the question on the Sleeping step)', () => {
  it('only people who answered yes take a bed there; answering no later frees it', async () => {
    await open();
    const yes = 'lady.yes@maptiler.com', unanswered = 'lady.unanswered@maptiler.com', no = 'lady.no@maptiler.com';
    await answer(yes, { ladiesRoom: true });
    await answer(unanswered, {});
    await answer(no, { ladiesRoom: false });
    expect(await takeBed(unanswered, 'capricorn', 0)).toMatchObject({ status: 409, json: { error: 'ladies_only' } });
    expect(await takeBed(no, 'capricorn', 0)).toMatchObject({ status: 409, json: { error: 'ladies_only' } });
    expect((await takeBed(no, 'uors', 0)).status).toBe(200); // any other room is fine
    expect((await takeBed(yes, 'capricorn', 0)).status).toBe(200);
    await answer(yes, { ladiesRoom: false });
    expect((await call('/beds', { as: yes })).json.some((b: { roomId: string }) => b.roomId === 'capricorn')).toBe(false);
  });

  it('holds beds there only for wished colleagues who answered yes; other wishes stay wishes', () => {
    const rooms = [{ id: 'l', beds: 4, extraBeds: 0, ladiesOnly: true }];
    const beds = [{ roomId: 'l', bedIndex: 0, email: 'me@example.com' }];
    const wishes = ['yes@example.com', 'no@example.com', 'new@example.com'].map((wishEmail) => ({ email: 'me@example.com', wishEmail }));
    const people = [{ email: 'me@example.com', going: 'yes', ladiesRoom: true }, { email: 'yes@example.com', going: 'yes', ladiesRoom: true }, { email: 'no@example.com', going: 'yes', ladiesRoom: null }];
    expect(bedHolds(rooms, beds, wishes, people).map((h) => h.forEmail)).toEqual(['yes@example.com']);
    // In an ordinary room the same wishes hold beds for everyone going.
    expect(bedHolds([{ ...rooms[0]!, ladiesOnly: false }], beds, wishes, people)).toHaveLength(3);
  });
});

describe('managers place people by hand on Accommodation', () => {
  const put = (body: object, as = M) => call('/manager/beds', { as, method: 'PUT', body });
  const bedOf = async (email: string) => {
    const id = (await call('/me', { as: email })).json.id;
    return ((await call('/beds', { as: M })).json as { roomId: string; bedIndex: number; person: string }[]).find((b) => b.person === id) ?? null;
  };

  it('places, moves and removes someone going (by email or person id); attendees may not', async () => {
    await open();
    const who = 'placed.person@maptiler.com';
    await answer(who, {});
    expect((await put({ person: who, bed: { roomId: 'arina', bedIndex: 0 } })).status).toBe(200);
    expect(await bedOf(who)).toMatchObject({ roomId: 'arina', bedIndex: 0 });
    const id = (await call('/me', { as: who })).json.id;
    expect((await put({ person: id, bed: { roomId: 'arina', bedIndex: 2 } })).status).toBe(200);
    expect(await bedOf(who)).toMatchObject({ roomId: 'arina', bedIndex: 2 });
    expect((await put({ person: who, bed: null })).status).toBe(200);
    expect(await bedOf(who)).toBeNull();
    expect((await put({ person: who, bed: { roomId: 'arina', bedIndex: 0 } }, who)).status).toBe(403);
    expect(await put({ person: 'nobody.going@maptiler.com', bed: { roomId: 'arina', bedIndex: 0 } })).toMatchObject({ status: 409, json: { error: 'not_going' } });
    expect(await put({ person: who, bed: { roomId: 'arina', bedIndex: 9 } })).toMatchObject({ status: 400, json: { error: 'bed_invalid' } });
  });

  it('refuses a bed someone else has', async () => {
    const a = 'taken.first@maptiler.com', b = 'taken.second@maptiler.com';
    await answer(a, {});
    await answer(b, {});
    expect((await put({ person: a, bed: { roomId: 'stuva', bedIndex: 0 } })).status).toBe(200);
    expect(await put({ person: b, bed: { roomId: 'stuva', bedIndex: 0 } })).toMatchObject({ status: 409, json: { error: 'bed_taken' } });
  });

  it('puts a snorer among non-snorers only after a confirmation', async () => {
    const quiet = 'override.quiet@maptiler.com', snorer = 'override.snorer@maptiler.com';
    await answer(quiet, { snores: false });
    await answer(snorer, { snores: true });
    expect((await takeBed(quiet, 'lavetscha', 0)).status).toBe(200);
    expect(await put({ person: snorer, bed: { roomId: 'lavetscha', bedIndex: 1 } })).toMatchObject({ status: 409, json: { error: 'snore_override' } });
    expect(await bedOf(snorer)).toBeNull();
    expect((await put({ person: snorer, bed: { roomId: 'lavetscha', bedIndex: 1 }, confirm: true })).status).toBe(200);
    expect((await call('/room-sleep', { as: quiet })).json.lavetscha).toEqual({ snore: 1, quiet: 1 }); // mixed
  });

  it('gives away a held bed: the hold no longer sits on it', async () => {
    const holder = 'hold.holder@maptiler.com', mate = 'hold.mate@maptiler.com', other = 'hold.other@maptiler.com';
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [holder, mate, other].map((email, i) => ({ email, firstName: `H${i}`, lastName: 'Example' })) } });
    for (const who of [holder, mate, other]) await answer(who, {});
    expect((await takeBed(holder, 'tschiervi', 0)).status).toBe(200);
    const mateId = (await call('/me', { as: mate })).json.id;
    await call('/me/roommates', { as: holder, method: 'PUT', body: { people: [mateId] } });
    const hold = ((await call('/bed-holds', { as: M })).json as { roomId: string; bedIndex: number; forPerson: string }[]).find((h) => h.forPerson === mateId)!;
    expect(hold).toMatchObject({ roomId: 'tschiervi' });
    expect((await put({ person: other, bed: { roomId: hold.roomId, bedIndex: hold.bedIndex } })).status).toBe(200);
    const after = (await call('/bed-holds', { as: M })).json as { roomId: string; bedIndex: number }[];
    expect(after.some((h) => h.roomId === hold.roomId && h.bedIndex === hold.bedIndex)).toBe(false);
  });

  it('never places anyone in, out of or within a ladies-only room (the ladies organise those)', async () => {
    const lady = 'ladies.self@maptiler.com', guest = 'ladies.guest@maptiler.com';
    await answer(lady, { ladiesRoom: true });
    await answer(guest, { ladiesRoom: true });
    expect((await takeBed(lady, 'lischana', 0)).status).toBe(200);
    expect(await put({ person: guest, bed: { roomId: 'lischana', bedIndex: 1 } })).toMatchObject({ status: 409, json: { error: 'ladies_room_self_managed' } });
    expect(await put({ person: lady, bed: { roomId: 'lischana', bedIndex: 2 } })).toMatchObject({ status: 409, json: { error: 'ladies_room_self_managed' } });
    expect(await put({ person: lady, bed: { roomId: 'arina', bedIndex: 1 } })).toMatchObject({ status: 409, json: { error: 'ladies_room_self_managed' } });
    expect(await put({ person: lady, bed: null })).toMatchObject({ status: 409, json: { error: 'ladies_room_self_managed' } });
    expect(await bedOf(lady)).toMatchObject({ roomId: 'lischana', bedIndex: 0 });
  });
});
