import { zValidator } from '@hono/zod-validator';
import { and, count, eq, gte, ne, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { chunkRows } from '../db/chunk';
import * as t from '../db/schema';
import type { AppEnv, Db } from '../env';
import { employeeImportSchema, employeeNicknameSchema, mealPlacesSchema, participantPatchSchema, seatSchema, SHOPPING_LINES, SHOPPING_MAX_LINES, shoppingLineSchema, shoppingLinesSchema, suggestRequestSchema, tripSettingsSchema, vehicleAreaSchema } from '../../shared/schema';
import { groupStarts, ownStart, startGroup, startHubs } from '../../shared/startPlaces';
import type { AttendeeRow, EmployeeRow, ExcelSyncResult, Kitchen, Overview, SeatArea, SeatPerson, ShoppingLine, ShoppingMenu, ShoppingSuggestion, Transport, TransportPerson } from '../../shared/types';
import { attendeeStatus, byMealTime, isEverybodyMeal, menuNeedsSync } from '../../shared/constants';
import { buildAttendees } from '../services/attendees';
import { buildSeating, checkSeat, withoutSeat, type Direction } from '../services/seating';
import { audit } from '../services/audit';
import { excelStatus, syncExcel } from '../services/excel';
import { buildKitchen } from '../services/kitchen';
import { kitchenByPerson, loadPeople } from '../services/people';
import { buildShoppingList, eatersOf } from '../services/shopping';
import { SUGGEST_DAILY_LIMIT, SuggestError, suggestIngredients } from '../services/suggest';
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
    db.select().from(t.seats).where(eq(t.seats.tripId, trip.id)),
    db.select().from(t.meals).where(eq(t.meals.tripId, trip.id)),
  ]);
  const vehicleIds = new Set((await db.select({ id: t.vehicles.id }).from(t.vehicles).where(eq(t.vehicles.tripId, trip.id))).map((v) => v.id));
  const going = people.filter((p) => p.going === 'yes');
  const kitchen = buildKitchen([], shifts, going.map((p) => p.email));
  const { nameOf } = await loadPeople(db, trip.id);
  const bedSet = new Set(beds.map((b) => b.email));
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
    // Same rule as the seating plan: a seat each way, unless travelling on their own that way.
    withoutSeat: withoutSeat(going, seats, vehicleIds),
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
  const { nameOf } = await loadPeople(db, trip.id);
  const rows: AttendeeRow[] = buildAttendees(people.map(toParticipant), emps, shifts, beds, rooms, nameOf);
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
      return { email: e.email, firstName: e.firstName, lastName: e.lastName, nickname: e.nickname, active: e.active, status: p ? attendeeStatus(p) : 'notStarted' as const };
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
  for (const chunk of chunkRows(t.employees, unique)) {
    await db.batch([
      db.insert(t.employees).values(chunk.map((e) => ({ ...e, nickname: e.nickname || null, active: true, importedAt: now }))).onConflictDoNothing(),
      ...chunk.map((e) => db.update(t.employees).set({
        firstName: e.firstName, lastName: e.lastName, active: true, importedAt: now,
        // A file with a Nickname column sets it (a blank cell clears it); a file without one keeps what is there.
        ...(e.nickname !== undefined ? { nickname: e.nickname || null } : {}),
      }).where(eq(t.employees.email, e.email))),
    ]);
  }
  // Everyone in this file got importedAt = now; anyone else is no longer on the list.
  const deactivated = await db.update(t.employees).set({ active: false })
    .where(and(eq(t.employees.active, true), ne(t.employees.importedAt, now)))
    .returning({ email: t.employees.email });
  await audit(db, c.get('user').email, 'employees.import', 'employees', null, { imported: unique.length, deactivated: deactivated.length });
  return c.json({ imported: unique.length, skipped: c.req.valid('json').employees.length - unique.length, deactivated: deactivated.length });
});

/** A manager corrects one person's nickname on the employee list (what the app calls them everywhere). */
manager.patch('/employees/:email', zValidator('json', employeeNicknameSchema, (r, c) => {
  if (!r.success) return c.json({ error: 'nickname_invalid' }, 400);
}), async (c) => {
  const db = c.get('db');
  const email = c.req.param('email').toLowerCase();
  const nickname = c.req.valid('json').nickname || null;
  const [row] = await db.update(t.employees).set({ nickname }).where(eq(t.employees.email, email)).returning({ email: t.employees.email });
  if (!row) return c.json({ error: 'not_found' }, 404);
  await audit(db, c.get('user').email, 'employee.nickname', 'employee', email, { nickname });
  return c.json({ email, nickname });
});

/**
 * Clear the imported invite list: every employee row goes (names included). People who already started registering
 * keep their answers; they are simply no longer on the invite list. A new import builds the list again.
 */
manager.delete('/employees', async (c) => {
  const db = c.get('db');
  const removed = await db.delete(t.employees).returning({ email: t.employees.email });
  await audit(db, c.get('user').email, 'employees.clear', 'employees', null, { removed: removed.length });
  return c.json({ removed: removed.length });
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
  const [meals, shifts, people, index] = await Promise.all([
    db.select().from(t.meals).where(eq(t.meals.tripId, trip.id)),
    db.select().from(t.shifts).where(eq(t.shifts.tripId, trip.id)),
    db.select({ email: t.participants.email, going: t.participants.going }).from(t.participants).where(eq(t.participants.tripId, trip.id)),
    loadPeople(db, trip.id),
  ]);
  // People as person ids, named through /people like the attendees' kitchen.
  const body: Kitchen = kitchenByPerson(buildKitchen(
    meals.map(({ tripId: _, ...m }) => m),
    shifts.map(({ mealId, email, role }) => ({ mealId, email, role })),
    people.filter((p) => p.going === 'yes').map((p) => p.email),
  ), index);
  return c.json(body);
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

/**
 * Shopping per chef's menu: every meal whose chef has written a menu, in meal order, with SHOPPING_LINES lines or, when
 * rows were added, every line up to the last saved one (empty ones included, so the table keeps its shape).
 */
manager.get('/shopping/menus', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [meals, shifts, lines, people] = await Promise.all([
    db.select().from(t.meals).where(eq(t.meals.tripId, trip.id)),
    db.select().from(t.shifts).where(and(eq(t.shifts.tripId, trip.id), eq(t.shifts.role, 'chef'))),
    db.select().from(t.shoppingLines).where(eq(t.shoppingLines.tripId, trip.id)),
    loadPeople(db, trip.id),
  ]);
  // The chef by the name everyone sees.
  const chefName = people.nameOf;
  const body: ShoppingMenu[] = meals.filter((m) => m.menu.trim()).sort(byMealTime).map((m) => {
    const chef = shifts.find((s) => s.mealId === m.id);
    const mine = lines.filter((x) => x.mealId === m.id);
    const length = Math.max(SHOPPING_LINES, ...mine.map((x) => x.line + 1));
    return {
      mealId: m.id, day: m.day, slot: m.slot, menu: m.menu.trim(), chef: chef ? chefName(chef.email) : null,
      lines: Array.from({ length }, (_, line): ShoppingLine => {
        const l = mine.find((x) => x.line === line);
        return { line, item: l?.item ?? '', qty: l?.qty ?? null, unit: l?.unit ?? '', shop: l?.shop ?? '' };
      }),
    };
  });
  return c.json(body);
});

/** Save one shopping line of a chef's menu (all fields empty: the line is cleared). */
manager.put('/shopping/menus/:mealId/lines/:line', zValidator('json', shoppingLineSchema), async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const mealId = c.req.param('mealId');
  const line = Number(c.req.param('line'));
  if (!Number.isInteger(line) || line < 0 || line >= SHOPPING_MAX_LINES) return c.json({ error: 'line_invalid' }, 400);
  const meal = (await db.select({ id: t.meals.id }).from(t.meals).where(and(eq(t.meals.tripId, trip.id), eq(t.meals.id, mealId))))[0];
  if (!meal) return c.json({ error: 'line_invalid' }, 404);
  const v = c.req.valid('json');
  const key = and(eq(t.shoppingLines.tripId, trip.id), eq(t.shoppingLines.mealId, mealId), eq(t.shoppingLines.line, line));
  if (!v.item && v.qty == null && !v.unit && !v.shop) await db.delete(t.shoppingLines).where(key);
  else {
    const set = { ...v, updatedAt: new Date().toISOString() };
    await db.insert(t.shoppingLines).values({ tripId: trip.id, mealId, line, ...set })
      .onConflictDoUpdate({ target: [t.shoppingLines.tripId, t.shoppingLines.mealId, t.shoppingLines.line], set });
  }
  await audit(db, c.get('user').email, 'shopping.line', 'meal', mealId, { line, ...v });
  return c.json({ ok: true });
});

/** Save several lines of one menu in one go (kept suggestions); empty lines are cleared. */
manager.put('/shopping/menus/:mealId/lines', zValidator('json', shoppingLinesSchema), async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const mealId = c.req.param('mealId');
  const meal = (await db.select({ id: t.meals.id }).from(t.meals).where(and(eq(t.meals.tripId, trip.id), eq(t.meals.id, mealId))))[0];
  if (!meal) return c.json({ error: 'line_invalid' }, 404);
  const updatedAt = new Date().toISOString();
  const { lines } = c.req.valid('json');
  const [first, ...rest] = lines.map(({ line, ...v }) => {
    const key = and(eq(t.shoppingLines.tripId, trip.id), eq(t.shoppingLines.mealId, mealId), eq(t.shoppingLines.line, line));
    if (!v.item && v.qty == null && !v.unit && !v.shop) return db.delete(t.shoppingLines).where(key);
    const set = { ...v, updatedAt };
    return db.insert(t.shoppingLines).values({ tripId: trip.id, mealId, line, ...set })
      .onConflictDoUpdate({ target: [t.shoppingLines.tripId, t.shoppingLines.mealId, t.shoppingLines.line], set });
  });
  // One statement per line (8 parameters each), all or nothing.
  await db.batch([first!, ...rest, audit(db, c.get('user').email, 'shopping.lines', 'meal', mealId, { lines })]);
  return c.json({ ok: true });
});

/** Whether "Suggest ingredients" is available (a Claude API key is set). */
manager.get('/shopping/suggest', (c) => c.json({ enabled: !!c.env.ANTHROPIC_API_KEY }));

/**
 * Claude's suggested ingredients for one chef's menu, for the people eating that meal. Nothing is saved: the page
 * shows the lines and a manager keeps or discards them. Only the dish, the meal and head counts (with diets) leave
 * the app; no names, emails or allergy notes.
 */
manager.post('/shopping/menus/:mealId/suggest', zValidator('json', suggestRequestSchema), async (c) => {
  const apiKey = c.env.ANTHROPIC_API_KEY;
  if (!apiKey) return c.json({ error: 'suggest_off' }, 503);
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const mealId = c.req.param('mealId');
  const meal = (await db.select().from(t.meals).where(and(eq(t.meals.tripId, trip.id), eq(t.meals.id, mealId))))[0];
  if (!meal || !meal.menu.trim()) return c.json({ error: 'menu_invalid' }, 404);
  const today = new Date().toISOString().slice(0, 10);
  const [used] = await db.select({ n: count() }).from(t.auditLog).where(and(eq(t.auditLog.action, 'shopping.suggest'), gte(t.auditLog.at, today)));
  if ((used?.n ?? 0) >= SUGGEST_DAILY_LIMIT) return c.json({ error: 'suggest_limit' }, 429);
  const people = await db.select().from(t.participants).where(eq(t.participants.tripId, trip.id));
  const eaters = eatersOf(meal, people);
  const { lang, current } = c.req.valid('json');
  // Logged before the call, so a failed call counts toward the daily limit too.
  await audit(db, c.get('user').email, 'shopping.suggest', 'meal', mealId, { menu: meal.menu, lang, current: current.length });
  try {
    const lines = await suggestIngredients(apiKey, {
      menu: meal.menu, day: meal.day, slot: meal.slot, lang, current,
      // Before anyone registers, the meal's planned head count.
      servings: eaters.length || meal.baseServings, diets: eaters.map((p) => p.diet),
    });
    return c.json({ lines } satisfies ShoppingSuggestion);
  } catch (e) {
    console.error('suggest', mealId, e instanceof Error ? e.message : e);
    if (e instanceof SuggestError && e.kind === 'busy') return c.json({ error: 'suggest_busy' }, 503);
    return c.json({ error: 'suggest_failed' }, 502);
  }
});

/** People going, grouped by where they start, with what they bring (own car, seats) and who can drive a van. */
manager.get('/transport', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [people, seats, vehicles, index] = await Promise.all([
    db.select().from(t.participants).where(and(eq(t.participants.tripId, trip.id), eq(t.participants.going, 'yes'))),
    db.select().from(t.seats).where(and(eq(t.seats.tripId, trip.id), eq(t.seats.direction, 'to'))),
    db.select().from(t.vehicles).where(eq(t.vehicles.tripId, trip.id)),
    loadPeople(db, trip.id),
  ]);
  const nameOf = index.nameOf;
  // Where the seating plan puts someone on the way to Scuol: a van by its name, an own car by its owner.
  const rideTo = (email: string): TransportPerson['rideTo'] => {
    const s = seats.find((x) => x.email === email);
    const v = s && vehicles.find((x) => x.id === s.vehicleId);
    if (!s || !v) return null;
    return { kind: v.kind, name: v.kind === 'car' && v.ownerEmail ? nameOf(v.ownerEmail) : v.name, driver: s.isDriver || s.seatIndex === 0 };
  };
  const person = (p: (typeof people)[number]): TransportPerson => ({
    email: p.email, name: nameOf(p.email), homePlace: p.homePlace, travelMode: p.travelMode,
    carSeats: p.carSeats, roofBox: p.roofBox, licence: p.licence, vanDriver: p.vanDriver, rideTo: rideTo(p.email),
  });
  const body: Transport = {
    groups: groupStarts(people, places).map(({ km: _km, members, ...g }) => ({ ...g, members: members.map(person) })),
    noStart: people.filter((p) => !startGroup(p, places)).map(person),
  };
  return c.json(body);
});

/** Load what the seating plan needs for a trip. */
async function seatingData(db: Db, tripId: string) {
  const [vehicles, seats, people, wishes, index] = await Promise.all([
    db.select().from(t.vehicles).where(eq(t.vehicles.tripId, tripId)),
    db.select().from(t.seats).where(eq(t.seats.tripId, tripId)),
    db.select().from(t.participants).where(eq(t.participants.tripId, tripId)),
    db.select().from(t.rideWishes).where(eq(t.rideWishes.tripId, tripId)),
    loadPeople(db, tripId),
  ]);
  const nameOf = index.nameOf;
  const person = (email: string): SeatPerson => {
    const p = people.find((x) => x.email === email);
    return {
      email, name: nameOf(email),
      // The parking-lot area: the departure town (see DEPARTURES), or the typed place when it is not on the map.
      area: p ? departureArea(p) : null,
      travelMode: p?.travelMode ?? null, licence: p?.licence ?? null, vanDriver: p?.vanDriver ?? false,
      // Wishes are emails of colleagues, or names as typed.
      rideWith: wishes.filter((w) => w.email === email).map((w) => nameOf(w.wishEmail)),
    };
  };
  // A van is parked where it departs from: an area it was moved to, or else the area of its start town. An own car
  // parks where its owner sets off: their departure town, or their own town when that is not one (Olomouc).
  const ownerStart = (email: string) => {
    const o = people.find((x) => x.email === email);
    return o ? ownStart(o, places) : null;
  };
  const areas = seatAreas();
  const vehicleArea = (v: { kind: string; fromPlace: string; ownerEmail: string | null }): SeatArea | null => {
    if (v.kind === 'car') return v.ownerEmail ? ownerStart(v.ownerEmail) : null;
    const chosen = areas.find((a) => a.key === v.fromPlace);
    if (chosen) return chosen;
    const pl = places[v.fromPlace];
    if (!pl) return v.fromPlace ? { key: `place:${v.fromPlace}`, name: v.fromPlace } : null;
    return departureArea({ homePlace: pl.name, homeLon: pl.lon, homeLat: pl.lat });
  };
  return { vehicles, seats, people, person, vehicleArea };
}

/** The departure town an answer (or a place) belongs to: the nearest of the DEPARTURES. */
function departureArea(a: { homePlace: string | null; homeLon: number | null; homeLat: number | null }): SeatArea | null {
  const g = startGroup(a, places);
  return g ? { key: g.key, name: g.name } : null;
}

/** Departure areas a van can be parked in: the departure towns only (DEPARTURES), never a stop on the way. */
function seatAreas(): SeatArea[] {
  return startHubs(places).map(([key, pl]) => ({ key, name: pl.name })).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
}

/** Seating plan for one direction (?direction=to|back): vehicles with driver and passengers, and who still waits for a seat. */
manager.get('/seating', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const direction: Direction = c.req.query('direction') === 'back' ? 'back' : 'to';
  const { vehicles, seats, people, person, vehicleArea } = await seatingData(db, trip.id);
  return c.json(buildSeating(direction, vehicles, seats, people, person, vehicleArea, seatAreas()));
});

/** Park a van in another departure area: its start town is the area's town. */
manager.patch('/vehicles/:id', zValidator('json', vehicleAreaSchema), async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const id = c.req.param('id');
  const { area } = c.req.valid('json');
  const target = seatAreas().find((a) => a.key === area);
  if (!target) return c.json({ error: 'vehicle_invalid' }, 400);
  const van = (await db.select().from(t.vehicles).where(and(eq(t.vehicles.tripId, trip.id), eq(t.vehicles.id, id), ne(t.vehicles.kind, 'car'))))[0];
  if (!van) return c.json({ error: 'vehicle_invalid' }, 404);
  // The departure text names the place: keep the time, put in the new area ("Sat 08:00 · Brno office" -> "Sat 08:00 · Praha").
  const departTo = `${van.departTo.split(' · ')[0] || ''} · ${target.name}`.replace(/^ · /, '');
  await db.update(t.vehicles).set({ fromPlace: area, departTo }).where(and(eq(t.vehicles.tripId, trip.id), eq(t.vehicles.id, id)));
  await audit(db, c.get('user').email, 'vehicle.area', 'vehicle', id, { area });
  return c.json({ ok: true });
});

/** Move someone into a seat (as driver or passenger) or out of any vehicle, for one direction. */
manager.put('/seats', zValidator('json', seatSchema), async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const move = c.req.valid('json');
  const { vehicles, seats, people } = await seatingData(db, trip.id);
  const error = checkSeat(move, people.find((p) => p.email === move.email), vehicles, seats);
  if (error) return c.json({ error }, 409);
  const where = and(eq(t.seats.tripId, trip.id), eq(t.seats.direction, move.direction), eq(t.seats.email, move.email));
  if (move.vehicleId === null) await db.delete(t.seats).where(where);
  else {
    const set = { vehicleId: move.vehicleId, seatIndex: move.seatIndex, isDriver: move.seatIndex === 0 };
    try {
      await db.insert(t.seats).values({ tripId: trip.id, direction: move.direction, email: move.email, ...set })
        .onConflictDoUpdate({ target: [t.seats.tripId, t.seats.direction, t.seats.email], set });
    } catch (e) {
      // Someone took that seat in the meantime (unique index seat_once). Drizzle keeps D1's message in `cause`.
      if (/seat_index|seat_once/.test(String((e as { cause?: unknown }).cause ?? e))) return c.json({ error: 'seat_taken' }, 409);
      throw e;
    }
  }
  await audit(db, c.get('user').email, 'seat.update', 'seat', move.email, move);
  return c.json({ ok: true });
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

/** "Update my Excel": whether it is set up and when it last wrote or checked the sheet. */
manager.get('/excel', async (c) => c.json(await excelStatus(c.env, c.get('db'))));

/** The manager's "Update my Excel" button: writes the sheet now if the data changed (at most once a minute). */
manager.post('/excel/sync', async (c) => {
  const db = c.get('db');
  const outcome = await syncExcel(c.env, db);
  if (outcome === 'off') return c.json({ error: 'excel_off' }, 503);
  if (outcome === 'busy') return c.json({ error: 'excel_busy' }, 429);
  if (outcome === 'failed') return c.json({ error: 'excel_failed' }, 502);
  await audit(db, c.get('user').email, 'excel.sync', 'excel', null, { outcome });
  return c.json({ ...(await excelStatus(c.env, db)), outcome } satisfies ExcelSyncResult);
});

/**
 * A manager changes a meal's cooking-helper and cleaning places (e.g. more people registered than planned). Never fewer
 * than already taken: the update itself checks the count, so a shift picked at the same moment cannot be squeezed out.
 */
manager.patch('/meals/:id/places', zValidator('json', mealPlacesSchema, (r, c) => {
  if (!r.success) return c.json({ error: 'places_invalid' }, 400);
}), async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const mealId = c.req.param('id');
  const { helpers, cleaners } = c.req.valid('json');
  const meal = (await db.select().from(t.meals).where(and(eq(t.meals.tripId, trip.id), eq(t.meals.id, mealId))))[0];
  // The whole-house clean-up is everybody's (no places); a meal nobody cooks has no helper places to change.
  if (!meal || isEverybodyMeal(meal) || (helpers !== undefined && meal.needCook < 1)) return c.json({ error: 'not_found' }, 404);
  const taken = (role: 'cook' | 'clean') =>
    sql`(SELECT COUNT(*) FROM ${t.shifts} WHERE ${t.shifts.tripId} = ${trip.id} AND ${t.shifts.mealId} = ${mealId} AND ${t.shifts.role} = ${role})`;
  const updated = await db.update(t.meals)
    .set({ ...(helpers !== undefined ? { needCook: helpers + 1 } : {}), ...(cleaners !== undefined ? { needClean: cleaners } : {}) })
    .where(and(
      eq(t.meals.tripId, trip.id), eq(t.meals.id, mealId),
      ...(helpers !== undefined ? [sql`${taken('cook')} <= ${helpers}`] : []),
      ...(cleaners !== undefined ? [sql`${taken('clean')} <= ${cleaners}`] : []),
    ))
    .returning({ needCook: t.meals.needCook, needClean: t.meals.needClean });
  if (!updated.length) return c.json({ error: 'places_below_taken' }, 409);
  await audit(db, c.get('user').email, 'meal.places', 'meal', mealId, { helpers, cleaners });
  return c.json({ id: mealId, helpers: Math.max(0, updated[0]!.needCook - 1), cleaners: updated[0]!.needClean });
});
