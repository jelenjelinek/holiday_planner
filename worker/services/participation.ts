// Rules that keep a person's registration consistent. Used by attendee routes and by managers filling in for someone.
import { and, eq, gte, inArray, ne } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import { arrivalIndex, dayIndex, helpPlaces, isEverybodyMeal, MAX_CAR_SEATS } from '../../shared/constants';
import type { ShiftRole } from '../../shared/constants';
import * as t from '../db/schema';
import type { Db } from '../env';
import { hasRequiredShifts, type ParticipantPatch } from '../../shared/schema';
import { DIRECTIONS, ownWay } from './seating';

/** Error codes returned as `{ error: code }`; the client translates them (src/i18n, `errors.*`). */
export type RuleError =
  | 'registration_closed' | 'going_required' | 'shifts_required' | 'shift_role_invalid' | 'shift_full'
  | 'chef_taken' | 'shift_before_arrival' | 'not_going' | 'not_chef' | 'bed_invalid' | 'bed_ladies_only' | 'bed_taken' | 'bed_held' | 'gear_taken';

interface MealCap { id: string; day: string; slot?: string; needCook: number; needClean: number }
interface ShiftIn { mealId: string; role: ShiftRole }

/** Everyone going needs one cooking shift (chef or cook) and one cleaning shift (rule in shared/schema.ts). */
export { hasRequiredShifts };

/**
 * Checks a person's requested shifts against the meals and everyone else's shifts:
 * the role must exist for that meal, the meal must not be full, one chef per meal, and not before the person arrives.
 * One cooking place is always the chef's: helpers fill the others (helpPlaces), so a chef never takes a helper's place.
 */
export function validateShifts(requested: ShiftIn[], meals: MealCap[], others: { mealId: string; role: string }[], arrive: string | null): RuleError | null {
  for (const s of requested) {
    const meal = meals.find((m) => m.id === s.mealId);
    if (!meal || isEverybodyMeal(meal)) return 'shift_role_invalid';
    if ((s.role === 'chef' && meal.needCook <= 0) || (s.role === 'cook' && helpPlaces(meal) <= 0) || (s.role === 'clean' && meal.needClean <= 0)) return 'shift_role_invalid';
    if (dayIndex(meal.day) < arrivalIndex(arrive)) return 'shift_before_arrival';
    const here = others.filter((o) => o.mealId === meal.id);
    if (s.role === 'chef' && here.some((o) => o.role === 'chef')) return 'chef_taken';
    if (s.role === 'chef') continue;
    const taken = here.filter((o) => o.role === s.role).length;
    if (taken >= (s.role === 'cook' ? helpPlaces(meal) : meal.needClean)) return 'shift_full';
  }
  return null;
}

/** Blanks these meals' menus and recipes. They belong to the chef: when the chef leaves, the next one starts empty. */
export const clearMenus = (db: Db, tripId: string, mealIds: string[]): BatchItem<'sqlite'>[] =>
  mealIds.length
    ? [db.update(t.meals).set({ menu: '', menuChangedBy: null, menuChangedAt: null, menuSyncedAt: null, recipeUrl: null, recipeText: null, recipeServings: null })
        .where(and(eq(t.meals.tripId, tripId), inArray(t.meals.id, mealIds)))]
    : [];

/**
 * Statements that remove a person's bed, shifts (and the menus they wrote as chef), seats, carried gear and own car
 * (freeing its passengers).
 */
export async function releaseEverything(db: Db, tripId: string, email: string): Promise<BatchItem<'sqlite'>[]> {
  const [cars, chefOf] = await Promise.all([
    db.select({ id: t.vehicles.id }).from(t.vehicles).where(and(eq(t.vehicles.tripId, tripId), eq(t.vehicles.ownerEmail, email))),
    db.select({ mealId: t.shifts.mealId }).from(t.shifts).where(and(eq(t.shifts.tripId, tripId), eq(t.shifts.email, email), eq(t.shifts.role, 'chef'))),
  ]);
  const carIds = cars.map((c) => c.id);
  return [
    ...clearMenus(db, tripId, chefOf.map((s) => s.mealId)),
    db.delete(t.shifts).where(and(eq(t.shifts.tripId, tripId), eq(t.shifts.email, email))),
    db.delete(t.bedAssignments).where(and(eq(t.bedAssignments.tripId, tripId), eq(t.bedAssignments.email, email))),
    db.delete(t.seats).where(and(eq(t.seats.tripId, tripId), eq(t.seats.email, email))),
    db.update(t.gearItems).set({ carrierEmail: null }).where(and(eq(t.gearItems.tripId, tripId), eq(t.gearItems.carrierEmail, email))),
    ...(carIds.length
      ? [
          db.delete(t.seats).where(and(eq(t.seats.tripId, tripId), inArray(t.seats.vehicleId, carIds))),
          db.delete(t.vehicles).where(and(eq(t.vehicles.tripId, tripId), inArray(t.vehicles.id, carIds))),
        ]
      : []),
  ];
}

/** Id of the vehicle row for someone's own car. */
export const carId = (email: string) => `car:${email}`;

/**
 * Saves a participant patch plus its side effects in one transaction:
 * - changing "going" withdraws the submitted registration (it must be submitted again);
 * - not going ("no", or "maybe" on older registrations) releases bed, shifts, seats and own car so others can take them;
 * - leaving the ladies-room choice frees a bed in a ladies-only room;
 * - "coming with my own car" keeps a vehicle row in sync (seats, start place) and seats the owner at its wheel both
 *   ways (not for a way travelled on their own); a smaller car frees the seats that no longer exist; giving the car
 *   up removes it and frees its passengers;
 * - travelling a way on their own frees that way's seat.
 */
/**
 * Van drivers need a driving licence: asking to be one without a licence (as saved, or in the same change) is refused.
 * The licence is the one after the change.
 */
export function vanDriverError(before: { licence: boolean | null } | undefined, patch: ParticipantPatch): 'van_driver_needs_licence' | null {
  const licence = patch.licence !== undefined ? patch.licence : before?.licence ?? null;
  return patch.vanDriver === true && licence !== true ? 'van_driver_needs_licence' : null;
}

export async function saveParticipant(db: Db, tripId: string, email: string, patch: ParticipantPatch) {
  const before = (await db.select().from(t.participants).where(and(eq(t.participants.tripId, tripId), eq(t.participants.email, email))))[0];
  const now = new Date().toISOString();
  const set: Partial<typeof t.participants.$inferInsert> = { ...patch, updatedAt: now };
  // No van driver without a licence: a licence answer other than yes (now or as saved) clears it in the same save.
  if ((patch.licence !== undefined ? patch.licence : before?.licence ?? null) !== true) set.vanDriver = false;
  const goingChanged = patch.going !== undefined && patch.going !== (before?.going ?? null);
  if (goingChanged) set.submittedAt = null;

  const extra: BatchItem<'sqlite'>[] = [];
  if (goingChanged && patch.going !== 'yes') extra.push(...(await releaseEverything(db, tripId, email)));
  if (patch.ladiesRoom !== undefined && !patch.ladiesRoom) {
    const ladiesRooms = (await db.select({ id: t.rooms.id }).from(t.rooms).where(and(eq(t.rooms.tripId, tripId), eq(t.rooms.ladiesOnly, true)))).map((r) => r.id);
    if (ladiesRooms.length) {
      extra.push(db.delete(t.bedAssignments).where(and(eq(t.bedAssignments.tripId, tripId), eq(t.bedAssignments.email, email), inArray(t.bedAssignments.roomId, ladiesRooms))));
    }
  }
  const after = { ...before, ...patch };
  const ownCar = after.going === 'yes' && after.travelMode === 'car';
  const mySeat = (d: string) => and(eq(t.seats.tripId, tripId), eq(t.seats.direction, d as 'to'), eq(t.seats.email, email));
  if (ownCar) {
    const car = { name: after.nickname || email.split('@')[0]!, seats: Math.min(after.carSeats ?? MAX_CAR_SEATS, MAX_CAR_SEATS), fromPlace: after.homePlace ?? '', note: after.roofBox ? 'roof box' : '' };
    extra.push(
      db.insert(t.vehicles).values({ tripId, id: carId(email), kind: 'car', ownerEmail: email, ...car })
        .onConflictDoUpdate({ target: [t.vehicles.tripId, t.vehicles.id], set: car }),
      // A smaller car: passengers in seats that no longer exist get no seat (back to the waiting list).
      db.delete(t.seats).where(and(eq(t.seats.tripId, tripId), eq(t.seats.vehicleId, carId(email)), gte(t.seats.seatIndex, car.seats))),
    );
    for (const d of DIRECTIONS) {
      if (ownWay(after, d)) { extra.push(db.delete(t.seats).where(mySeat(d))); continue; }
      // The owner drives their own car (seat 0) both ways; a seat elsewhere goes.
      const set = { vehicleId: carId(email), isDriver: true, seatIndex: 0 };
      extra.push(
        db.delete(t.seats).where(and(mySeat(d), ne(t.seats.vehicleId, carId(email)))),
        db.insert(t.seats).values({ tripId, direction: d, email, ...set }).onConflictDoUpdate({ target: [t.seats.tripId, t.seats.direction, t.seats.email], set }),
      );
    }
  } else if (before?.travelMode === 'car' && !(goingChanged && patch.going !== 'yes')) {
    extra.push(
      db.delete(t.seats).where(and(eq(t.seats.tripId, tripId), eq(t.seats.vehicleId, carId(email)))),
      db.delete(t.vehicles).where(and(eq(t.vehicles.tripId, tripId), eq(t.vehicles.id, carId(email)))),
    );
  }
  // Travelling a way on their own: no seat that way.
  if (!ownCar && (patch.arrive !== undefined || patch.depart !== undefined)) {
    for (const d of DIRECTIONS) if (ownWay(after, d)) extra.push(db.delete(t.seats).where(mySeat(d)));
  }
  const upsert = db.insert(t.participants)
    .values({ tripId, email, ...set })
    .onConflictDoUpdate({ target: [t.participants.tripId, t.participants.email], set })
    .returning();
  const [rows] = await db.batch([upsert, ...extra]);
  return rows[0]!;
}
