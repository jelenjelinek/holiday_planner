import { zValidator } from '@hono/zod-validator';
import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import * as t from '../db/schema';
import type { AppEnv, Db } from '../env';
import { bedSchema, participantPatchSchema, roommatesSchema, shiftsSchema } from '../../shared/schema';
import type { Me, Trip } from '../../shared/types';
import { ensureTrip, places, registrationState } from '../services/trip';
import { emptyParticipant, toParticipant } from './mappers';

export const attendee = new Hono<AppEnv>();

const nowIso = () => new Date().toISOString();

/** Attendees may edit only while registration is open; managers always. */
async function editable(db: Db, isManager: boolean) {
  const trip = await ensureTrip(db);
  return { trip, ok: isManager || registrationState(trip) === 'open' };
}

attendee.get('/me', async (c) => {
  const user = c.get('user');
  const onList = await c.get('db').select({ e: t.employees.email }).from(t.employees)
    .where(and(eq(t.employees.email, user.email), eq(t.employees.active, true)));
  const me: Me = { ...user, onInviteList: onList.length > 0, authMode: c.env.AUTH_MODE as Me['authMode'] };
  return c.json(me);
});

attendee.get('/trip', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [rooms, meals, vehicles, gear] = await Promise.all([
    db.select().from(t.rooms).where(eq(t.rooms.tripId, trip.id)),
    db.select().from(t.meals).where(eq(t.meals.tripId, trip.id)),
    db.select().from(t.vehicles).where(eq(t.vehicles.tripId, trip.id)),
    db.select().from(t.gearItems).where(eq(t.gearItems.tripId, trip.id)),
  ]);
  const body: Trip = {
    ...trip,
    registration: registrationState(trip),
    rooms: rooms.map(({ tripId: _, ...r }) => r),
    meals: meals.map(({ tripId: _, ...m }) => m),
    vehicles: vehicles.map(({ tripId: _, note: __, ...v }) => v),
    gear: gear.map(({ id, name, source, carrierEmail }) => ({ id, name, source, carrierEmail })),
    places,
  };
  return c.json(body);
});

attendee.get('/me/participant', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const email = c.get('user').email;
  const row = (await db.select().from(t.participants).where(and(eq(t.participants.tripId, trip.id), eq(t.participants.email, email))))[0];
  return c.json(row ? toParticipant(row) : emptyParticipant(email));
});

attendee.patch('/me/participant', zValidator('json', participantPatchSchema), async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration closed' }, 409);
  const patch = c.req.valid('json');
  const [row] = await db.insert(t.participants)
    .values({ tripId: trip.id, email: user.email, ...patch, updatedAt: nowIso() })
    .onConflictDoUpdate({ target: [t.participants.tripId, t.participants.email], set: { ...patch, updatedAt: nowIso() } })
    .returning();
  return c.json(toParticipant(row!));
});

attendee.post('/me/submit', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration closed' }, 409);
  const [row] = await db.update(t.participants).set({ submittedAt: nowIso(), updatedAt: nowIso() })
    .where(and(eq(t.participants.tripId, trip.id), eq(t.participants.email, user.email))).returning();
  if (!row) return c.json({ error: 'answer the questions first' }, 400);
  if (row.going === 'yes') {
    const mine = await db.select().from(t.shifts).where(and(eq(t.shifts.tripId, trip.id), eq(t.shifts.email, user.email)));
    const cooks = mine.some((s) => s.role !== 'clean');
    const cleans = mine.some((s) => s.role === 'clean');
    if (!cooks || !cleans) {
      await db.update(t.participants).set({ submittedAt: null }).where(and(eq(t.participants.tripId, trip.id), eq(t.participants.email, user.email)));
      return c.json({ error: 'everyone going needs one cooking and one cleaning shift' }, 400);
    }
  }
  return c.json(toParticipant(row));
});

/** Start over: delete my answers, shifts, bed, seats and roommate wishes for this trip. */
attendee.delete('/me/participant', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration closed' }, 409);
  const id = trip.id;
  const me = user.email;
  await db.batch([
    db.delete(t.participants).where(and(eq(t.participants.tripId, id), eq(t.participants.email, me))),
    db.delete(t.shifts).where(and(eq(t.shifts.tripId, id), eq(t.shifts.email, me))),
    db.delete(t.bedAssignments).where(and(eq(t.bedAssignments.tripId, id), eq(t.bedAssignments.email, me))),
    db.delete(t.seats).where(and(eq(t.seats.tripId, id), eq(t.seats.email, me))),
    db.delete(t.roommateWishes).where(and(eq(t.roommateWishes.tripId, id), eq(t.roommateWishes.email, me))),
  ]);
  // A driver who starts over also removes their own car and frees its passengers.
  const myCars = await db.select({ id: t.vehicles.id }).from(t.vehicles)
    .where(and(eq(t.vehicles.tripId, id), eq(t.vehicles.ownerEmail, me)));
  for (const car of myCars) {
    await db.batch([
      db.delete(t.seats).where(and(eq(t.seats.tripId, id), eq(t.seats.vehicleId, car.id))),
      db.delete(t.vehicles).where(and(eq(t.vehicles.tripId, id), eq(t.vehicles.id, car.id))),
    ]);
  }
  return c.json(emptyParticipant(user.email));
});

attendee.get('/me/shifts', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const rows = await db.select().from(t.shifts).where(and(eq(t.shifts.tripId, trip.id), eq(t.shifts.email, c.get('user').email)));
  return c.json(rows.map(({ mealId, role }) => ({ mealId, role })));
});

attendee.put('/me/shifts', zValidator('json', shiftsSchema), async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration closed' }, 409);
  const { shifts } = c.req.valid('json');
  const valid = new Set((await db.select({ id: t.meals.id }).from(t.meals).where(eq(t.meals.tripId, trip.id))).map((m) => m.id));
  const unique = [...new Map(shifts.filter((s) => valid.has(s.mealId)).map((s) => [s.mealId, s])).values()];
  await db.batch([
    db.delete(t.shifts).where(and(eq(t.shifts.tripId, trip.id), eq(t.shifts.email, user.email))),
    ...unique.map((s) => db.insert(t.shifts).values({ tripId: trip.id, mealId: s.mealId, email: user.email, role: s.role })),
  ]);
  return c.json(unique);
});

attendee.put('/me/bed', zValidator('json', bedSchema), async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration closed' }, 409);
  const bed = c.req.valid('json');
  const clear = db.delete(t.bedAssignments).where(and(eq(t.bedAssignments.tripId, trip.id), eq(t.bedAssignments.email, user.email)));
  if (!bed) {
    await clear;
    return c.json(null);
  }
  const room = (await db.select().from(t.rooms).where(and(eq(t.rooms.tripId, trip.id), eq(t.rooms.id, bed.roomId))))[0];
  if (!room || bed.bedIndex >= room.beds + room.extraBeds) return c.json({ error: 'no such bed' }, 400);
  if (room.ladiesOnly) {
    const p = (await db.select().from(t.participants).where(and(eq(t.participants.tripId, trip.id), eq(t.participants.email, user.email))))[0];
    if (!p?.ladiesRoom) return c.json({ error: 'this room is for ladies' }, 409);
  }
  const taken = await db.select().from(t.bedAssignments)
    .where(and(eq(t.bedAssignments.tripId, trip.id), eq(t.bedAssignments.roomId, bed.roomId), eq(t.bedAssignments.bedIndex, bed.bedIndex)));
  if (taken[0] && taken[0].email !== user.email) return c.json({ error: 'bed taken' }, 409);
  await db.batch([clear, db.insert(t.bedAssignments).values({ tripId: trip.id, roomId: bed.roomId, bedIndex: bed.bedIndex, email: user.email })]);
  return c.json(bed);
});

attendee.put('/me/roommates', zValidator('json', roommatesSchema), async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration closed' }, 409);
  const emails = [...new Set(c.req.valid('json').emails.filter((e) => e !== user.email))];
  await db.batch([
    db.delete(t.roommateWishes).where(and(eq(t.roommateWishes.tripId, trip.id), eq(t.roommateWishes.email, user.email))),
    ...emails.map((wishEmail) => db.insert(t.roommateWishes).values({ tripId: trip.id, email: user.email, wishEmail })),
  ]);
  return c.json({ emails });
});
