import { describe, expect, it } from 'vitest';
import { call } from './helpers';

const M = 'manager@maptiler.com';
const RIDER = 'transport.rider@maptiler.com';

describe('transport groups', () => {
  it('show where the seating plan puts someone, and stop counting them as needing a lift', async () => {
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: RIDER, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', homePlace: 'Brno', travelMode: 'ride', licence: true } });
    const rider = async () => (await call('/manager/transport', { as: M })).json.groups.flatMap((g: { members: object[] }) => g.members)
      .find((p: { email: string }) => p.email === RIDER);
    expect((await rider()).rideTo).toBeNull();

    expect((await call('/manager/seats', { as: M, method: 'PUT', body: { direction: 'to', email: RIDER, vehicleId: 'v2', seatIndex: 3 } })).status).toBe(200);
    expect((await rider()).rideTo).toEqual({ kind: 'van', name: 'Van 2', driver: false });
    // Only the way to Scuol counts here: a seat on the way back changes nothing.
    expect((await call('/manager/seats', { as: M, method: 'PUT', body: { direction: 'back', email: RIDER, vehicleId: 'v1', seatIndex: 0 } })).status).toBe(200);
    expect((await rider()).rideTo).toEqual({ kind: 'van', name: 'Van 2', driver: false });

    expect((await call('/manager/seats', { as: M, method: 'PUT', body: { direction: 'to', email: RIDER, vehicleId: null, seatIndex: null } })).status).toBe(200);
    expect((await rider()).rideTo).toBeNull();
  });

  it('refuse a van\'s driver seat to someone without a driving licence (409 no_licence)', async () => {
    const who = 'nolicence.rider@maptiler.com';
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', travelMode: 'ride', licence: false } });
    expect(await call('/manager/seats', { as: M, method: 'PUT', body: { direction: 'to', email: who, vehicleId: 'v1', seatIndex: 0 } })).toMatchObject({ status: 409, json: { error: 'no_licence' } });
    expect((await call('/manager/seats', { as: M, method: 'PUT', body: { direction: 'to', email: who, vehicleId: 'v1', seatIndex: 1 } })).status).toBe(200);
  });
});
