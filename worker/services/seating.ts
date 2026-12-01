// Who sits where: vehicles (vans and own cars) with their numbered seats, and the rules for moving a person.
// Seat 0 is the driver's; the others go front to back, left to right. A unique index (seat_once) keeps one person
// per seat, so two managers moving people at the same moment cannot overfill a vehicle.
import { canDrive, isCompanyVan, type VehicleKind } from '../../shared/constants';
import { ownStart, startGroup, startHubs, type Place, type StartAnswer } from '../../shared/startPlaces';
import type { SeatArea, SeatPerson, Seating, SeatingVehicle } from '../../shared/types';

export type SeatError = 'not_going' | 'seat_invalid' | 'seat_taken' | 'owner_drives' | 'own_travel' | 'no_licence';
export type Direction = 'to' | 'back';
export const DIRECTIONS: Direction[] = ['to', 'back'];

interface VehicleIn { id: string; kind: VehicleKind; name: string; seats: number; ownerEmail: string | null; fromPlace: string }
interface SeatIn { direction: string; email: string; vehicleId: string; isDriver: boolean; seatIndex: number | null }
interface PersonIn { email: string; going: string | null; arrive: string | null; depart: string | null; licence?: boolean | null; travelMode?: string | null }

/** People travelling on their own that way ("own" arrival or departure) need no seat in that direction. */
export const ownWay = (p: { arrive: string | null; depart: string | null }, d: Direction) => (d === 'to' ? p.arrive : p.depart) === 'own';

/**
 * Checks moving `email` to seat `seatIndex` of `vehicleId` (vehicleId null: out of any vehicle) for one direction.
 * Only people going and not travelling on their own that way; the vehicle and seat must exist and be free; an own
 * car is driven by its owner, who stays at its wheel; a van's driver seat needs a driving licence.
 */
export function checkSeat(
  move: { direction: Direction; email: string; vehicleId: string | null; seatIndex: number | null },
  person: PersonIn | undefined, vehicles: VehicleIn[], seats: SeatIn[],
): SeatError | null {
  if (!person || person.going !== 'yes') return 'not_going';
  const own = ownWay(person, move.direction);
  const ownCar = vehicles.find((v) => v.kind === 'car' && v.ownerEmail === move.email);
  if (ownCar && !own && (move.vehicleId !== ownCar.id || move.seatIndex !== 0)) return 'owner_drives';
  if (move.vehicleId === null) return null;
  if (own) return 'own_travel';
  const v = vehicles.find((x) => x.id === move.vehicleId);
  if (!v || move.seatIndex == null || move.seatIndex < 0 || move.seatIndex >= v.seats) return 'seat_invalid';
  if (v.kind === 'car' && (move.seatIndex === 0) !== (v.ownerEmail === move.email)) return 'owner_drives';
  if (v.kind !== 'car' && move.seatIndex === 0 && !canDrive({ licence: person.licence ?? null, travelMode: person.travelMode ?? null })) return 'no_licence';
  // Passengers ride in an own car only when its owner drives it that way.
  if (v.kind === 'car' && v.ownerEmail !== move.email
    && !seats.some((s) => s.direction === move.direction && s.vehicleId === v.id && s.email === v.ownerEmail)) return 'owner_drives';
  const others = seats.filter((s) => s.direction === move.direction && s.vehicleId === v.id && s.email !== move.email);
  if (others.some((s) => s.seatIndex === move.seatIndex) || others.length >= v.seats) return 'seat_taken';
  return null;
}

/**
 * Vehicles with who sits in which seat for one direction, and who going still has no seat that way. Nobody is lost:
 * rows without a seat number take the first free seat, and anyone beyond the vehicle's size is listed as extra.
 * Seats pointing at a vehicle that no longer exists count as no seat.
 */
export function buildSeating(
  direction: Direction, vehicles: VehicleIn[], seats: SeatIn[], people: PersonIn[], person: (email: string) => SeatPerson,
  vehicleArea: (v: VehicleIn) => SeatArea | null = () => null, areas: SeatArea[] = [],
): Seating {
  const ids = new Set(vehicles.map((v) => v.id));
  const here = seats.filter((s) => s.direction === direction && ids.has(s.vehicleId));
  const seated = new Set(here.map((s) => s.email));
  // An own car whose owner travels this way on their own is not on this way's plan (unless someone still sits in it).
  const ownerAway = (v: VehicleIn) => {
    const owner = v.kind === 'car' ? people.find((p) => p.email === v.ownerEmail) : undefined;
    return !!owner && ownWay(owner, direction) && !here.some((s) => s.vehicleId === v.id);
  };
  const list: SeatingVehicle[] = vehicles.filter((v) => !ownerAway(v))
    // Vans (passenger and cargo) first in their order, then own cars by owner name.
    .sort((a, b) => {
      const van = isCompanyVan(a.kind);
      if (van !== isCompanyVan(b.kind)) return van ? -1 : 1;
      return van ? a.id.localeCompare(b.id, undefined, { numeric: true }) : person(a.ownerEmail ?? '').name.localeCompare(person(b.ownerEmail ?? '').name, 'cs');
    })
    .map((v) => {
      const slots: (SeatPerson | null)[] = Array.from({ length: v.seats }, () => null);
      const loose: SeatPerson[] = [];
      for (const s of here.filter((x) => x.vehicleId === v.id)) {
        const i = s.seatIndex ?? (s.isDriver ? 0 : null);
        if (i != null && i >= 0 && i < v.seats && !slots[i]) slots[i] = person(s.email);
        else loose.push(person(s.email));
      }
      // Older rows without a seat number (and anything else out of place) take the first free passenger seat.
      const extra: SeatPerson[] = [];
      for (const p of loose) {
        const free = slots.findIndex((x, i) => i > 0 && !x);
        if (free > 0) slots[free] = p; else extra.push(p);
      }
      return {
        id: v.id, kind: v.kind, seats: v.seats, ownerEmail: v.ownerEmail, fromPlace: v.fromPlace,
        // An own car is named after its owner as everyone sees them (the vehicle row keeps a short name only).
        name: v.kind === 'car' && v.ownerEmail ? person(v.ownerEmail).name : v.name,
        area: vehicleArea(v),
        slots, extra,
      };
    });
  const going = people.filter((p) => p.going === 'yes');
  return {
    direction,
    vehicles: list,
    waiting: going.filter((p) => !seated.has(p.email) && !ownWay(p, direction)).map((p) => person(p.email)),
    onOwn: going.filter((p) => ownWay(p, direction)).length,
    areas,
  };
}

/** The departure area an answer (or a place) belongs to: its pickup group, the nearest starting place. */
export function departureArea(a: StartAnswer, places: Record<string, Place>): SeatArea | null {
  const g = startGroup(a, places);
  return g ? { key: g.key, name: g.name } : null;
}

/** Departure areas a van can be parked in: the starting places (known and own-car ones), never a stop on the way. */
export function seatAreas(places: Record<string, Place>): SeatArea[] {
  return startHubs(places).map(([key, pl]) => ({ key, name: pl.name })).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
}

/**
 * Where a vehicle is parked. A van: the area it was moved to, or else the area of its start place; a van whose area
 * is no longer a starting place (a removed town, a car's place gone) is in no area, so a manager parks it again.
 * An own car: where its owner sets off (see ownStart).
 */
export function vehicleArea(
  v: { kind: string; fromPlace: string; ownerEmail: string | null }, places: Record<string, Place>,
  owner: (email: string) => StartAnswer | undefined,
): SeatArea | null {
  if (v.kind === 'car') { const o = v.ownerEmail ? owner(v.ownerEmail) : undefined; return o ? ownStart(o, places) : null; }
  const chosen = seatAreas(places).find((a) => a.key === v.fromPlace);
  if (chosen) return chosen;
  const pl = places[v.fromPlace];
  if (pl) return departureArea({ homePlace: pl.name, homeLon: pl.lon, homeLat: pl.lat }, places);
  return null;
}

/** People going who still need a seat in at least one direction (the Overview count). */
export function withoutSeat(people: PersonIn[], seats: SeatIn[], vehicleIds: Set<string>) {
  const has = new Set(seats.filter((s) => vehicleIds.has(s.vehicleId)).map((s) => `${s.direction}|${s.email}`));
  return people.filter((p) => p.going === 'yes' && DIRECTIONS.some((d) => !ownWay(p, d) && !has.has(`${d}|${p.email}`))).length;
}
