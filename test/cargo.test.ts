import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import migration from '../migrations/0009_cargo_van.sql?raw';
import { isCompanyVan } from '../shared/constants';
import { vehicleArt } from '../src/lib/vehicles';
import { buildSeating, checkSeat } from '../worker/services/seating';
import { call } from './helpers';

const cargo = { id: 'v1', kind: 'cargo' as const, name: 'Cargo van', seats: 5, ownerEmail: null, fromPlace: 'brno', departTo: '', departBack: '' };
const van = { ...cargo, id: 'v2', kind: 'van' as const, name: 'Van 2', seats: 8 };
const car = { id: 'car:o@example.com', kind: 'car' as const, name: 'o', seats: 4, ownerEmail: 'o@example.com', fromPlace: 'Praha', departTo: '', departBack: '' };
const going = (email: string) => ({ email, going: 'yes', arrive: 'Sat', depart: 'Wed' });
const move = (email: string, vehicleId: string, seatIndex: number) => ({ direction: 'to' as const, email, vehicleId, seatIndex });
const name = (email: string) => ({ email, name: email.split('@')[0]!, area: null, travelMode: null, licence: null, vanDriver: false, rideWith: [] });

describe('the cargo van', () => {
  it('is a company van with 2 + 3 seats, drawn as the cargo van', () => {
    expect(isCompanyVan('cargo')).toBe(true);
    expect(isCompanyVan('van')).toBe(true);
    expect(isCompanyVan('car')).toBe(false);
    expect(vehicleArt('cargo')).toBe('cargo');
    expect(vehicleArt('car')).toBe('car');
  });
  it('has seats 0–4 (driver + 4)', () => {
    expect(checkSeat(move('a@example.com', 'v1', 0), { ...going('a@example.com'), licence: true }, [cargo], [])).toBeNull();
    expect(checkSeat(move('a@example.com', 'v1', 4), going('a@example.com'), [cargo], [])).toBeNull();
    expect(checkSeat(move('a@example.com', 'v1', 5), going('a@example.com'), [cargo], [])).toBe('seat_invalid');
    const full = [0, 1, 2, 3, 4].map((i) => ({ direction: 'to', email: `p${i}@example.com`, vehicleId: 'v1', isDriver: i === 0, seatIndex: i }));
    expect(checkSeat(move('a@example.com', 'v1', 3), going('a@example.com'), [cargo], full)).toBe('seat_taken');
  });
  it('parks with the vans, in template order, before own cars', () => {
    const s = buildSeating('to', [car, van, cargo], [{ direction: 'to', email: 'o@example.com', vehicleId: car.id, isDriver: true, seatIndex: 0 }], [going('o@example.com')], name);
    expect(s.vehicles.map((v) => [v.id, v.kind, v.slots.length])).toEqual([['v1', 'cargo', 5], ['v2', 'van', 8], [car.id, 'car', 4]]);
  });
});

describe('the cargo van in the API', () => {
  const M = 'manager@maptiler.com';
  const RIDER = 'cargo.rider@maptiler.com';
  it('seats people, shows in transport and My trip, and can move to another departure area', async () => {
    await call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
    await call('/me/participant', { as: RIDER, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', homePlace: 'Brno', travelMode: 'ride' } });
    expect((await call('/manager/seats', { as: M, method: 'PUT', body: { direction: 'to', email: RIDER, vehicleId: 'v1', seatIndex: 5 } })).json.error).toBe('seat_invalid');
    expect((await call('/manager/seats', { as: M, method: 'PUT', body: { direction: 'to', email: RIDER, vehicleId: 'v1', seatIndex: 4 } })).status).toBe(200);

    const transport = (await call('/manager/transport', { as: M })).json;
    const rider = transport.groups.flatMap((g: { members: { email: string }[] }) => g.members).find((p: { email: string }) => p.email === RIDER);
    expect(rider.rideTo).toEqual({ kind: 'cargo', name: 'Cargo van', driver: false });
    expect((await call('/me/ride', { as: RIDER })).json.to).toMatchObject({ vehicleId: 'v1', kind: 'cargo', name: 'Cargo van' });

    expect((await call('/manager/vehicles/v1', { as: M, method: 'PATCH', body: { area: 'praha' } })).status).toBe(200);
    const plan = (await call('/manager/seating?direction=to', { as: M })).json;
    expect(plan.vehicles.find((v: { id: string }) => v.id === 'v1').area?.key).toBe('praha');
  });
});

describe('migration 0009 on a trip created before the cargo van', () => {
  it('turns the 6-seat Van 1 into the 5-seat cargo van and frees the sixth seat; other vehicles stay', async () => {
    const db = env.DB;
    await db.batch([
      db.prepare("INSERT INTO vehicles (trip_id, id, kind, name, seats, from_place) VALUES ('old', 'v1', 'van', 'Van 1', 6, 'brno'), ('old', 'v2', 'van', 'Van 2', 8, 'brno'), ('old', 'car:x@example.com', 'car', 'x', 4, 'Praha')"),
      db.prepare("INSERT INTO seats (trip_id, direction, email, vehicle_id, is_driver, seat_index) VALUES ('old', 'to', 'a@example.com', 'v1', 0, 4), ('old', 'to', 'b@example.com', 'v1', 0, 5), ('old', 'to', 'c@example.com', 'v2', 0, 7)"),
    ]);
    for (const sql of migration.split('--> statement-breakpoint')) await db.prepare(sql).run();
    const vans = await db.prepare("SELECT id, kind, name, seats FROM vehicles WHERE trip_id = 'old' ORDER BY id").all();
    expect(vans.results).toEqual([
      { id: 'car:x@example.com', kind: 'car', name: 'x', seats: 4 },
      { id: 'v1', kind: 'cargo', name: 'Cargo van', seats: 5 },
      { id: 'v2', kind: 'van', name: 'Van 2', seats: 8 },
    ]);
    const seats = await db.prepare("SELECT email FROM seats WHERE trip_id = 'old' ORDER BY email").all();
    expect(seats.results.map((r) => r.email)).toEqual(['a@example.com', 'c@example.com']);
    // Running it again changes nothing.
    for (const sql of migration.split('--> statement-breakpoint')) await db.prepare(sql).run();
    expect((await db.prepare("SELECT COUNT(*) AS n FROM vehicles WHERE trip_id = 'old' AND kind = 'cargo'").first<{ n: number }>())!.n).toBe(1);
  });
});
