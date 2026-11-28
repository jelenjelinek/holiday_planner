import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { isVanDriver } from '../shared/constants';
import { getDb } from '../worker/db/client';
import * as t from '../worker/db/schema';
import { checkSeat } from '../worker/services/seating';
import { ensureTrip } from '../worker/services/trip';
import { call } from './helpers';

const M = 'manager@maptiler.com';
const open = () => call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
const patch = (as: string, body: object) => call('/me/participant', { as, method: 'PATCH', body });

describe('a van driver needs a driving licence', () => {
  it('the badge rule: a van driver only with licence yes', () => {
    expect(isVanDriver({ vanDriver: true, licence: true })).toBe(true);
    expect(isVanDriver({ vanDriver: true, licence: false })).toBe(false);
    expect(isVanDriver({ vanDriver: true, licence: null })).toBe(false);
    expect(isVanDriver({ vanDriver: false, licence: true })).toBe(false);
  });

  it('every combination through the API: van driver only with a licence, saved or in the same change', async () => {
    await open();
    const cases: [boolean | null, boolean, number][] = [
      [true, true, 200], [true, false, 200], [false, true, 400], [false, false, 200], [null, true, 400], [null, false, 200],
    ];
    for (const [i, [licence, vanDriver, status]] of cases.entries()) {
      const who = `van.combo${i}@maptiler.com`;
      const r = await patch(who, { going: 'yes', travelMode: 'ride', licence, vanDriver });
      expect(r.status, `licence ${licence}, van ${vanDriver}`).toBe(status);
      if (status === 400) expect(r.json).toEqual({ error: 'van_driver_needs_licence' });
    }
    // Asking for the van later, against the licence already saved.
    const later = 'van.later@maptiler.com';
    await patch(later, { going: 'yes', travelMode: 'ride', licence: false });
    expect(await patch(later, { vanDriver: true })).toMatchObject({ status: 400, json: { error: 'van_driver_needs_licence' } });
    await patch(later, { licence: true });
    expect((await patch(later, { vanDriver: true })).json).toMatchObject({ licence: true, vanDriver: true });
  });

  it('answering no (or clearing the licence) takes the van away in the same save', async () => {
    const who = 'van.clear@maptiler.com';
    await patch(who, { going: 'yes', travelMode: 'ride', licence: true, vanDriver: true });
    expect((await patch(who, { licence: false })).json).toMatchObject({ licence: false, vanDriver: false });
    await patch(who, { licence: true, vanDriver: true });
    expect((await patch(who, { licence: null })).json).toMatchObject({ licence: null, vanDriver: false });
  });

  it('the same for managers editing someone\'s answers', async () => {
    const who = 'van.managed@maptiler.com';
    await patch(who, { going: 'yes', travelMode: 'ride', licence: false });
    expect(await call(`/manager/participants/${who}`, { as: M, method: 'PATCH', body: { vanDriver: true } })).toMatchObject({ status: 400, json: { error: 'van_driver_needs_licence' } });
    expect((await call(`/manager/participants/${who}`, { as: M, method: 'PATCH', body: { licence: true, vanDriver: true } })).json).toMatchObject({ vanDriver: true });
    expect((await call(`/manager/participants/${who}`, { as: M, method: 'PATCH', body: { licence: false } })).json).toMatchObject({ vanDriver: false });
  });

  it('older answers saved without a licence never show a van driver (answers, Attendees, Transport, seating)', async () => {
    const db = getDb(env.DB);
    const trip = await ensureTrip(db);
    const who = 'van.older@maptiler.com';
    await db.insert(t.participants).values({ tripId: trip.id, email: who, going: 'yes', travelMode: 'ride', homePlace: 'Brno', licence: false, vanDriver: true });
    expect((await call('/me/participant', { as: who })).json).toMatchObject({ vanDriver: false });
    const row = ((await call('/manager/attendees', { as: M })).json as { email: string; vanDriver: boolean }[]).find((r) => r.email === who);
    expect(row?.vanDriver).toBe(false);
    const transport = (await call('/manager/transport', { as: M })).json as { groups: { members: { email: string; vanDriver: boolean }[] }[]; noStart: { email: string; vanDriver: boolean }[] };
    const member = [...transport.groups.flatMap((g) => g.members), ...transport.noStart].find((m) => m.email === who);
    expect(member?.vanDriver).toBe(false);
    const seating = (await call('/manager/seating?direction=to', { as: M })).json as { waiting: { email: string; vanDriver: boolean }[] };
    expect(seating.waiting.find((p) => p.email === who)?.vanDriver).toBe(false);
  });

  it('still keeps a van\'s driver seat for licence holders only, whatever the van-driver flag says', () => {
    const van = { id: 'v1', kind: 'van' as const, name: 'Van 1', seats: 8, ownerEmail: null, fromPlace: 'brno', departTo: '', departBack: '' };
    const move = { direction: 'to' as const, email: 'a@example.com', vehicleId: 'v1', seatIndex: 0 };
    const person = { email: 'a@example.com', going: 'yes', arrive: 'Sat', depart: 'Wed' };
    expect(checkSeat(move, { ...person, licence: false, travelMode: 'ride' }, [van], [])).toBe('no_licence');
    expect(checkSeat(move, { ...person, licence: true, travelMode: 'ride' }, [van], [])).toBeNull();
  });
});
