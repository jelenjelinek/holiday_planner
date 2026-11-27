import { zValidator } from '@hono/zod-validator';
import { and, eq, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import * as t from '../db/schema';
import type { AppEnv } from '../env';
import { employeeImportSchema, participantPatchSchema, tripSettingsSchema } from '../../shared/schema';
import { groupStarts, startGroup } from '../../shared/startPlaces';
import type { AttendeeRow, EmployeeRow, Overview, Transport, TransportPerson } from '../../shared/types';
import { attendeeStatus, byMealTime, menuNeedsSync } from '../../shared/constants';
import { buildAttendees } from '../services/attendees';
import { audit } from '../services/audit';
import { buildKitchen } from '../services/kitchen';
import { buildShoppingList } from '../services/shopping';
import { saveParticipant } from '../services/participation';
import { ensureTrip, places } from '../services/trip';
import { toParticipant } from './mappers';

export const manager = new Hono<AppEnv>();

manager.get('/overview', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [people, emps, shifts, beds, seats, meals] = await Promise.all([
    db.select().from(t.participants).where(eq(t.participants.tripId, trip.id)),
    db.select().from(t.employees).where(eq(t.employees.active, true)),
    db.select().from(t.shifts).where(eq(t.shifts.tripId, trip.id)),
    db.select().from(t.bedAssignments).where(eq(t.bedAssignments.tripId, trip.id)),
    db.select().from(t.seats).where(and(eq(t.seats.tripId, trip.id), eq(t.seats.direction, 'to'))),
    db.select().from(t.meals).where(eq(t.meals.tripId, trip.id)),
  ]);
  const going = people.filter((p) => p.going === 'yes');
  const kitchen = buildKitchen([], shifts, going.map((p) => p.email));
  const nameOf = (email: string) => {
    const p = people.find((x) => x.email === email);
    const e = emps.find((x) => x.email === email);
    return p?.nickname || (e ? `${e.firstName} ${e.lastName}`.trim() : email.split('@')[0]!);
  };
  const bedSet = new Set(beds.map((b) => b.email));
  const seatSet = new Set(seats.map((s) => s.email));
  const byEmail = new Set(people.map((p) => p.email));
  const o: Overview = {
    invited: emps.length,
    // Same status rule as the Attendees and Invitations pages.
    registered: people.filter((p) => attendeeStatus(p) === 'registered').length,
    inProgress: people.filter((p) => attendeeStatus(p) === 'inProgress').length,
    notGoing: people.filter((p) => attendeeStatus(p) === 'notGoing').length,
    notStarted: emps.filter((e) => !byEmail.has(e.email)).length,
    going: going.length,
    missingShifts: kitchen.missing.length,
    withoutBed: going.filter((p) => !bedSet.has(p.email)).length,
    withoutSeat: going.filter((p) => p.travelMode !== 'car' && !seatSet.has(p.email)).length,
    menuChanges: meals.filter(menuNeedsSync).sort(byMealTime).map((m) => ({
      mealId: m.id, day: m.day, slot: m.slot, menu: m.menu, changedBy: nameOf(m.menuChangedBy ?? ''), changedAt: m.menuChangedAt!,
    })),
  };
  return c.json(o);
});

manager.get('/participants', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const rows = await db.select().from(t.participants).where(eq(t.participants.tripId, trip.id));
  return c.json(rows.map(toParticipant));
});

/** Everyone who has started registering, alphabetical, with their answers in short, shifts and bed. */
manager.get('/attendees', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [people, emps, shifts, beds, rooms] = await Promise.all([
    db.select().from(t.participants).where(eq(t.participants.tripId, trip.id)),
    db.select({ email: t.employees.email, firstName: t.employees.firstName, lastName: t.employees.lastName, active: t.employees.active }).from(t.employees),
    db.select({ email: t.shifts.email, role: t.shifts.role }).from(t.shifts).where(eq(t.shifts.tripId, trip.id)),
    db.select({ email: t.bedAssignments.email, roomId: t.bedAssignments.roomId }).from(t.bedAssignments).where(eq(t.bedAssignments.tripId, trip.id)),
    db.select({ id: t.rooms.id, name: t.rooms.name }).from(t.rooms).where(eq(t.rooms.tripId, trip.id)),
  ]);
  const rows: AttendeeRow[] = buildAttendees(people.map(toParticipant), emps, shifts, beds, rooms);
  return c.json(rows);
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
    db.select({ email: t.participants.email, going: t.participants.going, submittedAt: t.participants.submittedAt }).from(t.participants).where(eq(t.participants.tripId, trip.id)),
  ]);
  const byEmail = new Map(people.map((p) => [p.email, p]));
  const cs = new Intl.Collator('cs', { sensitivity: 'base' });
  const rows: EmployeeRow[] = emps
    .map((e) => {
      const p = byEmail.get(e.email);
      return { email: e.email, firstName: e.firstName, lastName: e.lastName, active: e.active, status: p ? attendeeStatus(p) : 'notStarted' as const };
    })
    .sort((a, b) => cs.compare(a.lastName, b.lastName) || cs.compare(a.firstName, b.firstName));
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

/** People going, grouped by where they start, with what they bring (own car, seats) and who can drive a van. */
manager.get('/transport', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [people, emps] = await Promise.all([
    db.select().from(t.participants).where(and(eq(t.participants.tripId, trip.id), eq(t.participants.going, 'yes'))),
    db.select().from(t.employees),
  ]);
  const names = new Map(emps.map((e) => [e.email, `${e.firstName} ${e.lastName}`.trim()]));
  const person = (p: (typeof people)[number]): TransportPerson => ({
    email: p.email, name: p.nickname || names.get(p.email) || p.email.split('@')[0]!, homePlace: p.homePlace, travelMode: p.travelMode,
    carSeats: p.carSeats, roofBox: p.roofBox, licence: p.licence, vanDriver: p.vanDriver,
  });
  const body: Transport = {
    groups: groupStarts(people, places).map(({ km: _km, members, ...g }) => ({ ...g, members: members.map(person) })),
    noStart: people.filter((p) => !startGroup(p, places)).map(person),
  };
  return c.json(body);
});

/** A manager has gone through a chef's new menu with the chef (ingredients updated by hand): clear the flag. */
manager.post('/meals/:id/synced', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const mealId = c.req.param('id');
  await db.update(t.meals).set({ menuSyncedAt: new Date().toISOString() }).where(and(eq(t.meals.tripId, trip.id), eq(t.meals.id, mealId)));
  await audit(db, c.get('user').email, 'meal.menu_synced', 'meal', mealId);
  return c.json({ ok: true });
});
