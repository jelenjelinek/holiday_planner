import { desc, eq } from 'drizzle-orm';
import template from '../../seed/trip-template.json';
import { chunkRows } from '../db/chunk';
import * as t from '../db/schema';
import type { Db } from '../env';
import type { VehicleKind } from '../../shared/constants';
import type { RegistrationState } from '../../shared/types';
import { withOwnCarStarts, type OwnCarAnswer, type Place } from '../../shared/startPlaces';

/**
 * Current trip = the newest one. If the database is empty, create it from seed/trip-template.json.
 * Seeding is one D1 batch (a single transaction) and every insert skips existing rows, so two first requests
 * arriving at once cannot duplicate or half-create the trip.
 */
export async function ensureTrip(db: Db) {
  const existing = await db.select().from(t.trips).orderBy(desc(t.trips.startDate)).limit(1);
  if (existing[0]) return existing[0];
  const tp = template.trip;
  const id = tp.start.slice(0, 4);
  const ingredients = template.meals.flatMap((m) => m.ingredients.map((i) => ({ tripId: id, mealId: m.id, ...i })));
  const extras = template.extras.map((x) => ({ tripId: id, ...x }));
  await db.batch([
    db.insert(t.trips).values({
      id, name: tp.name, place: tp.place, startDate: tp.start, days: tp.days,
      registrationOpens: tp.registrationOpens, registrationCloses: tp.registrationCloses,
    }).onConflictDoNothing(),
    ...template.rooms.map((r) => db.insert(t.rooms).values({ tripId: id, ...r }).onConflictDoNothing()),
    ...template.meals.map(({ ingredients: _i, ...m }) => db.insert(t.meals).values({ tripId: id, ...m, time: '', cleanTime: '' }).onConflictDoNothing()),
    ...template.vehicles.map((v) => db.insert(t.vehicles).values({ tripId: id, kind: v.kind as VehicleKind, fromPlace: v.from, id: v.id, name: v.name, seats: v.seats }).onConflictDoNothing()),
    ...template.gear.map((g) => db.insert(t.gearItems).values({ tripId: id, id: g.id, name: g.name, source: g.source as 'brno' | 'swiss' }).onConflictDoNothing()),
    ...chunkRows(t.mealIngredients, ingredients).map((rows) => db.insert(t.mealIngredients).values(rows).onConflictDoNothing()),
    ...chunkRows(t.shoppingExtras, extras).map((rows) => db.insert(t.shoppingExtras).values(rows).onConflictDoNothing()),
  ]);
  return (await db.select().from(t.trips).where(eq(t.trips.id, id)))[0]!;
}

export function registrationState(
  trip: { registrationOpens: string; registrationCloses: string; registrationOverride: 'open' | 'closed' | null },
  now = new Date(),
): RegistrationState {
  if (trip.registrationOverride) return trip.registrationOverride;
  if (now < new Date(trip.registrationOpens)) return 'scheduled';
  if (now > new Date(trip.registrationCloses)) return 'closed';
  return 'open';
}

/** The template's places: the known starting places, the stops on the routes and Scuol. */
export const places = template.places as Record<string, Place>;
/** The trip's places with every own car's departure place added as a starting place (see withOwnCarStarts). */
export const tripPlaces = (people: OwnCarAnswer[]) => withOwnCarStarts(places, people);
