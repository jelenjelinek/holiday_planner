import { describe, expect, it } from 'vitest';
import { buildSeating, checkSeat, withoutSeat } from '../worker/services/seating';
import { call } from './helpers';

const van = { id: 'v1', kind: 'van' as const, name: 'Van 1', seats: 8, ownerEmail: null, fromPlace: 'brno' };
const car = { id: 'car:o@example.com', kind: 'car' as const, name: 'o', seats: 3, ownerEmail: 'o@example.com', fromPlace: 'Praha' };
const going = (email: string, extra = {}) => ({ email, going: 'yes', arrive: 'Sat', depart: 'Wed', ...extra });
const seat = (email: string, vehicleId: string, seatIndex: number | null, direction = 'to') => ({ direction, email, vehicleId, isDriver: seatIndex === 0, seatIndex });
const move = (email: string, vehicleId: string | null, seatIndex: number | null) => ({ direction: 'to' as const, email, vehicleId, seatIndex });
const name = (email: string) => ({ email, name: email.split('@')[0]!, area: null, travelMode: null, licence: null, vanDriver: false, rideWith: [] });

describe('seat rules', () => {
  it('puts people going in a free seat of an existing vehicle', () => {
    expect(checkSeat(move('a@example.com', 'v1', 3), going('a@example.com'), [van], [])).toBeNull();
    expect(checkSeat(move('a@example.com', 'v1', 3), going('a@example.com'), [van], [seat('b@example.com', 'v1', 3)])).toBe('seat_taken');
    expect(checkSeat(move('a@example.com', 'v1', 8), going('a@example.com'), [van], [])).toBe('seat_invalid'); // seats 0–7
    expect(checkSeat(move('a@example.com', 'v9', 1), going('a@example.com'), [van], [])).toBe('seat_invalid');
    expect(checkSeat(move('a@example.com', 'v1', 0), { ...going('a@example.com'), licence: true }, [van], [seat('d@example.com', 'v1', 0)])).toBe('seat_taken'); // one driver
  });
  it('gives a van\'s driver seat only to someone with a driving licence (own-car drivers have one)', () => {
    expect(checkSeat(move('a@example.com', 'v1', 0), going('a@example.com'), [van], [])).toBe('no_licence'); // not answered
    expect(checkSeat(move('a@example.com', 'v1', 0), { ...going('a@example.com'), licence: false }, [van], [])).toBe('no_licence');
    expect(checkSeat(move('a@example.com', 'v1', 0), { ...going('a@example.com'), licence: true }, [van], [])).toBeNull();
    expect(checkSeat(move('a@example.com', 'v1', 0), { ...going('a@example.com'), travelMode: 'car' }, [van], [])).toBeNull();
    // Without a licence any other seat is fine; an own car's wheel stays its owner's whatever the answer.
    expect(checkSeat(move('a@example.com', 'v1', 1), { ...going('a@example.com'), licence: false }, [van], [])).toBeNull();
    expect(checkSeat(move('o@example.com', car.id, 0), going('o@example.com'), [van, car], [])).toBeNull();
  });
  it('refuses people not going or travelling on their own that way', () => {
    expect(checkSeat(move('a@example.com', 'v1', 1), { ...going('a@example.com'), going: 'no' }, [van], [])).toBe('not_going');
    expect(checkSeat(move('a@example.com', 'v1', 1), undefined, [van], [])).toBe('not_going');
    expect(checkSeat(move('a@example.com', 'v1', 1), going('a@example.com', { arrive: 'own' }), [van], [])).toBe('own_travel');
  });
  it('keeps car owners at the wheel of their own car', () => {
    expect(checkSeat(move('o@example.com', 'v1', 1), going('o@example.com'), [van, car], [])).toBe('owner_drives');
    expect(checkSeat(move('o@example.com', null, null), going('o@example.com'), [van, car], [])).toBe('owner_drives');
    expect(checkSeat(move('o@example.com', car.id, 1), going('o@example.com'), [van, car], [])).toBe('owner_drives');
    expect(checkSeat(move('a@example.com', car.id, 0), going('a@example.com'), [van, car], [])).toBe('owner_drives');
    expect(checkSeat(move('a@example.com', car.id, 2), going('a@example.com'), [van, car], [seat('o@example.com', car.id, 0)])).toBeNull();
    // Travelling that way on their own, the owner needs no seat.
    expect(checkSeat(move('o@example.com', null, null), going('o@example.com', { arrive: 'own' }), [van, car], [])).toBeNull();
  });
});

describe('seating plan', () => {
  it('draws people in their seats, vans first, and lists who still waits', () => {
    const people = [going('a@example.com'), going('b@example.com'), going('o@example.com'), going('own@example.com', { arrive: 'own' }), { ...going('n@example.com'), going: 'no' }];
    const s = buildSeating('to', [car, van], [seat('o@example.com', car.id, 0), seat('a@example.com', 'v1', 5)], people, name);
    expect(s.vehicles.map((v) => v.id)).toEqual(['v1', car.id]);
    expect(s.vehicles[0]!.slots.map((p) => p?.email ?? null)).toEqual([null, null, null, null, null, 'a@example.com', null, null]);
    expect(s.vehicles[1]!.slots[0]?.email).toBe('o@example.com');
    expect(s.waiting.map((p) => p.email)).toEqual(['b@example.com']);
    expect(s.onOwn).toBe(1);
  });
  it('never loses anyone: unnumbered seats take a free seat, overflow is listed, seats in deleted vehicles count as none', () => {
    const seats = [seat('a@example.com', car.id, null), seat('b@example.com', car.id, 1), seat('c@example.com', car.id, 7), seat('d@example.com', car.id, null), seat('g@example.com', 'gone', 1)];
    const people = ['a', 'b', 'c', 'd', 'g'].map((x) => going(`${x}@example.com`));
    const s = buildSeating('to', [car], seats, people, name);
    const v = s.vehicles[0]!;
    // b keeps seat 1; seat 7 does not exist in a 1+2 car, so a (no number) takes the free seat 2 and c, d are over capacity.
    expect(v.slots.map((p) => p?.email ?? null)).toEqual([null, 'b@example.com', 'a@example.com']);
    expect(v.extra.map((p) => p.email).sort()).toEqual(['c@example.com', 'd@example.com']);
    expect(s.waiting.map((p) => p.email)).toEqual(['g@example.com']);
  });
  it('counts people still needing a seat either way, like the plan', () => {
    const people = [going('a@example.com'), going('b@example.com', { depart: 'own' }), going('c@example.com', { arrive: 'own', depart: 'own' })];
    const seats = [seat('a@example.com', 'v1', 1), seat('a@example.com', 'v1', 1, 'back'), seat('b@example.com', 'v1', 2)];
    expect(withoutSeat(people, seats, new Set(['v1']))).toBe(0);
    expect(withoutSeat(people, seats.slice(1), new Set(['v1']))).toBe(1); // a has no seat to Scuol
  });
});

describe('seating API', () => {
  const M = 'manager@maptiler.com';
  const open = () => call('/manager/trip', { as: M, method: 'PATCH', body: { registrationOverride: 'open' } });
  const plan = async (d: 'to' | 'back') => (await call(`/manager/seating?direction=${d}`, { as: M })).json;
  const put = (body: object) => call('/manager/seats', { as: M, method: 'PUT', body });

  it('moves people into seats and out again, for managers only', async () => {
    const who = 'seat.rider@maptiler.com';
    await open();
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', travelMode: 'ride' } });
    expect((await call('/manager/seating', { as: who })).status).toBe(403);
    let p = await plan('to');
    expect(p.vehicles.filter((v: { kind: string }) => v.kind !== 'car').map((v: { kind: string; seats: number }) => [v.kind, v.seats])).toEqual([['cargo', 5], ['van', 8], ['van', 8]]);
    expect(p.waiting.map((x: { email: string }) => x.email)).toContain(who);
    expect((await put({ direction: 'to', email: who, vehicleId: 'v2', seatIndex: 4 })).status).toBe(200);
    p = await plan('to');
    expect(p.vehicles.find((v: { id: string }) => v.id === 'v2').slots[4]?.email).toBe(who);
    expect((await plan('back')).waiting.map((x: { email: string }) => x.email)).toContain(who); // the way back is separate
    expect((await call('/me/ride', { as: who })).json.to).toMatchObject({ vehicleId: 'v2', name: 'Van 2' });
    // Another person cannot take the same seat.
    const other = 'seat.other@maptiler.com';
    await call('/me/participant', { as: other, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed' } });
    expect((await put({ direction: 'to', email: other, vehicleId: 'v2', seatIndex: 4 })).json.error).toBe('seat_taken');
    expect((await put({ direction: 'to', email: who, vehicleId: null, seatIndex: null })).status).toBe(200);
    expect((await put({ direction: 'to', email: who, vehicleId: 'v9', seatIndex: 1 })).json.error).toBe('seat_invalid');
  });

  it('seats car owners at their wheel both ways, frees seats of a smaller car and of a way travelled alone', async () => {
    const owner = 'seat.owner@maptiler.com', rider = 'seat.passenger@maptiler.com';
    await open();
    await call('/me/participant', { as: owner, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', travelMode: 'car', carSeats: 4 } });
    const carIdOf = `car:${owner}`;
    for (const d of ['to', 'back'] as const) expect((await plan(d)).vehicles.find((v: { id: string }) => v.id === carIdOf).slots[0]?.email).toBe(owner);
    await call('/me/participant', { as: rider, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', travelMode: 'ride' } });
    expect((await put({ direction: 'to', email: rider, vehicleId: carIdOf, seatIndex: 3 })).status).toBe(200);
    expect((await put({ direction: 'to', email: rider, vehicleId: carIdOf, seatIndex: 4 })).json.error).toBe('seat_invalid'); // 1+3 at most
    // The owner shrinks the car to 1+2: the rider in seat 3 is back on the waiting list.
    await call('/me/participant', { as: owner, method: 'PATCH', body: { carSeats: 3 } });
    expect((await plan('to')).waiting.map((x: { email: string }) => x.email)).toContain(rider);
    // The rider goes to Scuol on their own: their seat that way goes, and they are not waiting that way.
    expect((await put({ direction: 'to', email: rider, vehicleId: 'v1', seatIndex: 2 })).status).toBe(200);
    await call('/me/participant', { as: rider, method: 'PATCH', body: { arrive: 'own' } });
    const to = await plan('to');
    expect(to.vehicles.find((v: { id: string }) => v.id === 'v1').slots[2]).toBeNull();
    expect(to.waiting.map((x: { email: string }) => x.email)).not.toContain(rider);
    // The owner goes home on their own: their car is not on the way-back plan and takes no passengers that way.
    await call('/me/participant', { as: owner, method: 'PATCH', body: { depart: 'own' } });
    expect((await plan('back')).vehicles.find((v: { id: string }) => v.id === carIdOf)).toBeUndefined();
    expect((await put({ direction: 'back', email: rider, vehicleId: carIdOf, seatIndex: 1 })).json.error).toBe('owner_drives');
    expect((await plan('to')).vehicles.find((v: { id: string }) => v.id === carIdOf).slots[0]?.email).toBe(owner);
  });

  it('parks vehicles in departure areas; a van can move to another area', async () => {
    let p = await plan('to');
    expect(p.areas.map((a: { key: string }) => a.key)).toEqual(expect.arrayContaining(['brno', 'praha']));
    expect(p.vehicles.find((v: { id: string }) => v.id === 'v3').area).toMatchObject({ key: 'brno', name: 'Brno' });
    expect((await call('/manager/vehicles/v3', { as: M, method: 'PATCH', body: { area: 'praha' } })).status).toBe(200);
    p = await plan('to');
    // The van is in the chosen area; no departure times are kept.
    const v3 = p.vehicles.find((v: { id: string }) => v.id === 'v3');
    expect(v3.area).toMatchObject({ key: 'praha' });
    expect(v3).not.toHaveProperty('depart');
    // Only the starting places are areas: never a stop on the way.
    expect(p.areas.map((a: { key: string }) => a.key).sort()).toEqual(['aegeri', 'brno', 'cb', 'jesenik', 'praha', 'zrh']);
    expect((await call('/manager/vehicles/v3', { as: M, method: 'PATCH', body: { area: 'nurnberg' } })).status).toBe(400);
    expect((await call('/manager/vehicles/v3', { as: M, method: 'PATCH', body: { area: 'jesenik' } })).status).toBe(200);
    expect((await plan('to')).vehicles.find((v: { id: string }) => v.id === 'v3').area).toMatchObject({ key: 'jesenik', name: 'Jeseník' });
    expect((await call('/manager/vehicles/v3', { as: M, method: 'PATCH', body: { area: 'scuol' } })).json.error).toBe('vehicle_invalid');
    expect((await call('/manager/vehicles/v3', { as: M, method: 'PATCH', body: { area: 'nowhere' } })).status).toBe(400);
    expect((await call('/manager/vehicles/v3', { as: 'seat.rider@maptiler.com', method: 'PATCH', body: { area: 'brno' } })).status).toBe(403);
    // Someone starting in Brno waits in the same area as the Brno vans; own cars cannot be moved.
    const local = 'seat.brno@maptiler.com';
    await call('/me/participant', { as: local, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', homePlace: 'Brno' } });
    p = await plan('to');
    expect(p.waiting.find((x: { email: string }) => x.email === local).area).toMatchObject({ key: 'brno' });
    expect(p.vehicles.find((v: { id: string }) => v.id === 'v1').area).toMatchObject({ key: 'brno' });
    expect((await call(`/manager/vehicles/${encodeURIComponent('car:seat.owner@maptiler.com')}`, { as: M, method: 'PATCH', body: { area: 'brno' } })).status).toBe(404);
    // An own car parks where its owner sets off: Olomouc is its own parking area, not the Brno one.
    const driver = 'olomouc.driver@maptiler.com';
    await call('/me/participant', { as: driver, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', homePlace: 'Olomouc', homeLon: 17.25, homeLat: 49.59, travelMode: 'car', carSeats: 4 } });
    p = await plan('to');
    expect(p.vehicles.find((v: { ownerEmail: string | null }) => v.ownerEmail === driver).area).toEqual({ key: 'place:olomouc', name: 'Olomouc' });
    // The car's place is a starting place now: an area for vans and a pickup area for people nearby.
    expect(p.areas.map((a: { key: string }) => a.key)).toContain('place:olomouc');
    expect((await call('/manager/vehicles/v3', { as: M, method: 'PATCH', body: { area: 'place:olomouc' } })).status).toBe(200);
    const near = 'prostejov.rider@maptiler.com';
    await call('/me/participant', { as: near, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', homePlace: 'Prostějov', homeLon: 17.11, homeLat: 49.47, travelMode: 'ride' } });
    p = await plan('to');
    expect(p.vehicles.find((v: { id: string }) => v.id === 'v3').area).toEqual({ key: 'place:olomouc', name: 'Olomouc' });
    expect(p.waiting.find((x: { email: string }) => x.email === near).area).toEqual({ key: 'place:olomouc', name: 'Olomouc' });
    // Attendees see the place (name and coordinates) as a starting place, never whose car it is.
    const places = (await call('/trip', { as: near })).json.places;
    expect(places['place:olomouc']).toEqual({ name: 'Olomouc', lon: 17.25, lat: 49.59 });
    // When the driver no longer goes by car, the place goes, and a van parked there waits for a new area.
    await call('/me/participant', { as: driver, method: 'PATCH', body: { travelMode: 'ride' } });
    p = await plan('to');
    expect(p.areas.map((a: { key: string }) => a.key)).not.toContain('place:olomouc');
    expect(p.vehicles.find((v: { id: string }) => v.id === 'v3').area).toBeNull();
    expect(p.waiting.find((x: { email: string }) => x.email === near).area).toMatchObject({ key: 'brno' });
  });

  it('stores travel companion wishes and shows them on the seating plan', async () => {
    const who = 'ride.wisher@maptiler.com';
    await open();
    await call('/me/participant', { as: who, method: 'PATCH', body: { going: 'yes', arrive: 'Sat', depart: 'Wed', nickname: 'Wisher' } });
    await call('/me/participant', { as: 'ride.friend@maptiler.com', method: 'PATCH', body: { going: 'yes', nickname: 'Friendy' } });
    const r = await call('/me/ridemates', { as: who, method: 'PUT', body: { emails: ['ride.friend@maptiler.com', 'Some Name', who] } });
    // A colleague comes back as their person id (never the email); a typed name as typed; never yourself.
    const friend = (await call('/me', { as: 'ride.friend@maptiler.com' })).json.id;
    expect(r.json.people).toEqual([friend, 'Some Name']);
    expect([...(await call('/me/ridemates', { as: who })).json.people].sort()).toEqual(['Some Name', friend].sort());
    const p = await plan('to');
    expect([...p.waiting.find((x: { email: string }) => x.email === who).rideWith].sort()).toEqual(['Friendy', 'Some Name']);
    expect((await call('/me/ridemates', { as: who, method: 'PUT', body: { emails: ['a', 'b', 'c', 'd', 'e'] } })).status).toBe(400); // at most 4
  });
});
