import { zValidator } from '@hono/zod-validator';
import { and, eq, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import * as t from '../db/schema';
import type { AppEnv } from '../env';
import { employeeImportSchema, participantPatchSchema, tripSettingsSchema } from '../../shared/schema';
import type { EmployeeRow, Overview } from '../../shared/types';
import { audit } from '../services/audit';
import { buildKitchen } from '../services/kitchen';
import { buildShoppingList } from '../services/shopping';
import { saveParticipant } from '../services/participation';
import { ensureTrip } from '../services/trip';
import { toParticipant } from './mappers';

export const manager = new Hono<AppEnv>();

manager.get('/overview', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [people, emps, shifts, beds, seats] = await Promise.all([
    db.select().from(t.participants).where(eq(t.participants.tripId, trip.id)),
    db.select().from(t.employees).where(eq(t.employees.active, true)),
    db.select().from(t.shifts).where(eq(t.shifts.tripId, trip.id)),
    db.select().from(t.bedAssignments).where(eq(t.bedAssignments.tripId, trip.id)),
    db.select().from(t.seats).where(and(eq(t.seats.tripId, trip.id), eq(t.seats.direction, 'to'))),
  ]);
  const going = people.filter((p) => p.going === 'yes');
  const kitchen = buildKitchen([], shifts, going.map((p) => p.email));
  const bedSet = new Set(beds.map((b) => b.email));
  const seatSet = new Set(seats.map((s) => s.email));
  const byEmail = new Set(people.map((p) => p.email));
  const o: Overview = {
    invited: emps.length,
    registered: people.filter((p) => p.submittedAt).length,
    inProgress: people.filter((p) => !p.submittedAt).length,
    notStarted: emps.filter((e) => !byEmail.has(e.email)).length,
    going: going.length,
    missingShifts: kitchen.missing.length,
    withoutBed: going.filter((p) => !bedSet.has(p.email)).length,
    withoutSeat: going.filter((p) => p.travelMode !== 'car' && !seatSet.has(p.email)).length,
  };
  return c.json(o);
});

manager.get('/participants', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const rows = await db.select().from(t.participants).where(eq(t.participants.tripId, trip.id));
  return c.json(rows.map(toParticipant));
});

/** Managers can fill in or correct anyone's answers (e.g. for people who never open the app). */
manager.patch('/participants/:email', zValidator('json', participantPatchSchema), async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const email = c.req.param('email').toLowerCase();
  if (!email.endsWith('@' + c.env.ALLOWED_EMAIL_DOMAIN)) return c.json({ error: 'bad_email' }, 400);
  const patch = c.req.valid('json');
  const row = await saveParticipant(db, trip.id, email, patch);
  await audit(db, c.get('user').email, 'participant.update', 'participant', email, patch);
  return c.json(toParticipant(row));
});

manager.get('/employees', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [emps, people] = await Promise.all([
    db.select().from(t.employees),
    db.select({ email: t.participants.email, submittedAt: t.participants.submittedAt }).from(t.participants).where(eq(t.participants.tripId, trip.id)),
  ]);
  const submitted = new Set(people.filter((p) => p.submittedAt).map((p) => p.email));
  const rows: EmployeeRow[] = emps
    .map((e) => ({ email: e.email, firstName: e.firstName, lastName: e.lastName, active: e.active, registered: submitted.has(e.email) }))
    .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
  return c.json(rows);
});

/**
 * Replace the invite list from the employee .xlsx (parsed in the browser, sent as JSON).
 * People missing from the new file are deactivated, not deleted, so their answers stay.
 */
manager.post('/employees/import', zValidator('json', employeeImportSchema), async (c) => {
  const db = c.get('db');
  const list = c.req.valid('json').employees.filter((e) => e.email.endsWith('@' + c.env.ALLOWED_EMAIL_DOMAIN));
  const unique = [...new Map(list.map((e) => [e.email, e])).values()];
  if (unique.length === 0) return c.json({ error: 'import_empty' }, 400);
  const now = new Date().toISOString();
  for (let i = 0; i < unique.length; i += 20) {
    const chunk = unique.slice(i, i + 20);
    await db.batch([
      db.insert(t.employees).values(chunk.map((e) => ({ ...e, active: true, importedAt: now }))).onConflictDoNothing(),
      ...chunk.map((e) => db.update(t.employees).set({ firstName: e.firstName, lastName: e.lastName, active: true, importedAt: now }).where(eq(t.employees.email, e.email))),
    ]);
  }
  // Everyone in this file got importedAt = now; anyone else is no longer on the list.
  const deactivated = await db.update(t.employees).set({ active: false })
    .where(and(eq(t.employees.active, true), ne(t.employees.importedAt, now)))
    .returning({ email: t.employees.email });
  await audit(db, c.get('user').email, 'employees.import', 'employees', null, { imported: unique.length, deactivated: deactivated.length });
  return c.json({ imported: unique.length, skipped: c.req.valid('json').employees.length - unique.length, deactivated: deactivated.length });
});

manager.patch('/trip', zValidator('json', tripSettingsSchema), async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const patch = c.req.valid('json');
  const [row] = await db.update(t.trips).set(patch).where(eq(t.trips.id, trip.id)).returning();
  await audit(db, c.get('user').email, 'trip.update', 'trip', trip.id, patch);
  return c.json(row);
});

manager.get('/kitchen', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [meals, shifts, people] = await Promise.all([
    db.select().from(t.meals).where(eq(t.meals.tripId, trip.id)),
    db.select().from(t.shifts).where(eq(t.shifts.tripId, trip.id)),
    db.select({ email: t.participants.email, going: t.participants.going }).from(t.participants).where(eq(t.participants.tripId, trip.id)),
  ]);
  return c.json(buildKitchen(
    meals.map(({ tripId: _, ...m }) => m),
    shifts.map(({ mealId, email, role }) => ({ mealId, email, role })),
    people.filter((p) => p.going === 'yes').map((p) => p.email),
  ));
});

manager.get('/shopping', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [meals, ings, people, extras] = await Promise.all([
    db.select().from(t.meals).where(eq(t.meals.tripId, trip.id)),
    db.select().from(t.mealIngredients).where(eq(t.mealIngredients.tripId, trip.id)),
    db.select({ going: t.participants.going, arrive: t.participants.arrive, depart: t.participants.depart }).from(t.participants).where(eq(t.participants.tripId, trip.id)),
    db.select().from(t.shoppingExtras).where(eq(t.shoppingExtras.tripId, trip.id)),
  ]);
  return c.json(buildShoppingList(meals, ings, people, extras));
});
