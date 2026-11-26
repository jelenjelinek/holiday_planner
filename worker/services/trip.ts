import { desc, eq } from 'drizzle-orm';
import template from '../../seed/trip-template.json';
import * as t from '../db/schema';
import type { Db } from '../env';
import type { RegistrationState } from '../../shared/types';

/** Current trip = the newest one. If the database is empty, create it from seed/trip-template.json. */
export async function ensureTrip(db: Db) {
  const existing = await db.select().from(t.trips).orderBy(desc(t.trips.startDate)).limit(1);
  if (existing[0]) return existing[0];
  const tp = template.trip;
  const id = tp.start.slice(0, 4);
  await db.batch([
    db.insert(t.trips).values({
      id, name: tp.name, place: tp.place, startDate: tp.start, days: tp.days,
      registrationOpens: tp.registrationOpens, registrationCloses: tp.registrationCloses,
    }).onConflictDoNothing(),
    ...template.rooms.map((r) => db.insert(t.rooms).values({ tripId: id, ...r }).onConflictDoNothing()),
    ...template.meals.map(({ ingredients: _i, ...m }) => db.insert(t.meals).values({ tripId: id, ...m }).onConflictDoNothing()),
    ...template.vehicles.map((v) => db.insert(t.vehicles).values({ tripId: id, kind: 'van', fromPlace: v.from, id: v.id, name: v.name, seats: v.seats, departTo: v.departTo, departBack: v.departBack }).onConflictDoNothing()),
    ...template.gear.map((g) => db.insert(t.gearItems).values({ tripId: id, id: g.id, name: g.name, source: g.source as 'brno' | 'swiss' }).onConflictDoNothing()),
  ]);
  // Ingredients and extras have autoincrement ids; insert in chunks (D1 allows 100 bound parameters per query).
  const ings = template.meals.flatMap((m) => m.ingredients.map((i) => ({ tripId: id, mealId: m.id, ...i })));
  for (let i = 0; i < ings.length; i += 12) await db.insert(t.mealIngredients).values(ings.slice(i, i + 12));
  const extras = template.extras.map((x) => ({ tripId: id, ...x }));
  for (let i = 0; i < extras.length; i += 15) await db.insert(t.shoppingExtras).values(extras.slice(i, i + 15));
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

export const places = template.places as Record<string, { name: string; lon: number; lat: number }>;
