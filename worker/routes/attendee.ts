import { zValidator } from '@hono/zod-validator';
import { and, eq, inArray, isNull, ne, or } from 'drizzle-orm';
import { Hono } from 'hono';
import * as t from '../db/schema';
import type { AppEnv, Db } from '../env';
import { bedSchema, gearSchema, mealsMissingRecipe, menuSchema, participantPatchSchema, recipeSchema, ridematesSchema, roommatesSchema, shiftsSchema } from '../../shared/schema';
import { byMealOrder, isEverybodyMeal, KITCHEN_STEP } from '../../shared/constants';
import { travelGroups } from '../../shared/routes';
import { groupStarts } from '../../shared/startPlaces';
import type { BedHold, BedTaken, Kitchen, Me, MyRide, People, PersonId, RideLeg, StartGroupCount, TravelGroupCount, Trip, WishedBy, Wishes } from '../../shared/types';
import { kitchenByPerson, loadPeople, personIdOf, wishIn, wishOut, type PeopleIndex } from '../services/people';
import { audit } from '../services/audit';
import { bedHolds } from '../services/beds';
import { fitsRoom, mayUseLadiesRoom, roomSleep } from '../../shared/rooms';
import { buildKitchen, mealOf } from '../services/kitchen';
import { clearMenus, hasRequiredShifts, releaseEverything, saveParticipant, validateShifts, vanDriverError } from '../services/participation';
import { ensureTrip, registrationState, tripPlaces } from '../services/trip';
import { emptyParticipant, toParticipant } from './mappers';

/** The answers that decide starting places (see withOwnCarStarts). */
const startCols = {
  going: t.participants.going, travelMode: t.participants.travelMode,
  homePlace: t.participants.homePlace, homeLon: t.participants.homeLon, homeLat: t.participants.homeLat,
};

export const attendee = new Hono<AppEnv>();

/** Attendees may edit only while registration is open; managers always. */
async function editable(db: Db, isManager: boolean) {
  const trip = await ensureTrip(db);
  return { trip, ok: isManager || registrationState(trip) === 'open' };
}

const myShifts = (db: Db, tripId: string, email: string) =>
  db.select().from(t.shifts).where(and(eq(t.shifts.tripId, tripId), eq(t.shifts.email, email)));

/** An own car as attendees see it: keyed by its owner's person id, not the email in the stored id. */
const carIdFor = (people: PeopleIndex, ownerEmail: string) => `car:${people.idOf(ownerEmail) ?? 'unknown'}`;

const findParticipant = async (db: Db, tripId: string, email: string) =>
  (await db.select().from(t.participants).where(and(eq(t.participants.tripId, tripId), eq(t.participants.email, email))))[0];

attendee.get('/me', async (c) => {
  const user = c.get('user');
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [listed, people] = await Promise.all([
    db.select({ active: t.employees.active, nickname: t.employees.nickname }).from(t.employees).where(eq(t.employees.email, user.email)),
    loadPeople(db, trip.id),
  ]);
  const me: Me = {
    ...user, name: people.nameOf(user.email), id: people.idOf(user.email) ?? await personIdOf(db, user.email),
    listNickname: !!listed[0]?.nickname?.trim(), onInviteList: !!listed[0]?.active, authMode: c.env.AUTH_MODE as Me['authMode'],
  };
  return c.json(me);
});

attendee.get('/trip', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [rooms, meals, vehicles, gear, people] = await Promise.all([
    db.select().from(t.rooms).where(eq(t.rooms.tripId, trip.id)),
    db.select().from(t.meals).where(eq(t.meals.tripId, trip.id)),
    db.select().from(t.vehicles).where(eq(t.vehicles.tripId, trip.id)),
    db.select().from(t.gearItems).where(eq(t.gearItems.tripId, trip.id)),
    loadPeople(db, trip.id),
  ]);
  const answers = await db.select(startCols).from(t.participants).where(eq(t.participants.tripId, trip.id));
  const body: Trip = {
    ...trip,
    registration: registrationState(trip),
    rooms: rooms.map(({ tripId: _, ...r }) => r),
    // People as ids, never emails: who changed a menu stays with the managers.
    meals: meals.map(mealOf).map(({ menuChangedBy: _, ...m }) => m).sort(byMealOrder),
    // Own cars: the id and name come from the owner as everyone sees them (the stored ones hold the email).
    // Departure times stay in D1 ('' for new trips) but are not shown: they change too often.
    vehicles: vehicles.map(({ tripId: _, note: __, departTo: _to, departBack: _back, ownerEmail, ...v }) => ({
      ...v, ...(ownerEmail ? { id: carIdFor(people, ownerEmail), name: people.nameOf(ownerEmail) } : {}), owner: ownerEmail ? people.idOf(ownerEmail) : null,
    })),
    gear: gear.map(({ id, name, source, carrierEmail }) => ({ id, name, source, carrier: carrierEmail ? people.idOf(carrierEmail) : null })),
    // Known places plus own cars' departure places (name and rounded coordinates only, never whose).
    places: tripPlaces(answers),
  };
  return c.json(body);
});

/** Display names for everyone on the invite list or registered (roommate wishes, crews, rooms), by person id. */
attendee.get('/people', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const body: People = (await loadPeople(db, trip.id)).byId;
  return c.json(body);
});

/** Everyone invited (active on the employee list), as person ids: the roommate and ride pickers offer these. */
attendee.get('/invited', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const body: PersonId[] = (await loadPeople(db, trip.id)).invited;
  return c.json(body);
});

/** Pickup groups with the number of people going in each, so attendees see who starts near them. */
attendee.get('/start-groups', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const rows = await db.select(startCols).from(t.participants).where(eq(t.participants.tripId, trip.id));
  const groups = groupStarts(rows.filter((r) => r.going === 'yes'), tripPlaces(rows));
  return c.json(groups.map((g): StartGroupCount => ({ key: g.key, name: g.name, count: g.members.length })));
});

/** People going per travel group (where they join the convoy), with a breakdown by start town; counts only. */
attendee.get('/travel-groups', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const rows = await db.select(startCols).from(t.participants).where(eq(t.participants.tripId, trip.id));
  const body: TravelGroupCount[] = travelGroups(rows.filter((r) => r.going === 'yes'), tripPlaces(rows));
  return c.json(body);
});

/** Kitchen crews per meal, so attendees can see which shifts still need people. */
attendee.get('/kitchen', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [meals, shifts, people] = await Promise.all([
    db.select().from(t.meals).where(eq(t.meals.tripId, trip.id)),
    db.select().from(t.shifts).where(eq(t.shifts.tripId, trip.id)),
    loadPeople(db, trip.id),
  ]);
  const body: Kitchen = kitchenByPerson(buildKitchen(meals.map(mealOf).map(({ menuChangedBy: _, ...m }) => m), shifts.map(({ mealId, email, role }) => ({ mealId, email, role })), []), people);
  return c.json(body);
});

/** Taken beds (room, bed, who) for the house plan. */
attendee.get('/beds', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [rows, people] = await Promise.all([db.select().from(t.bedAssignments).where(eq(t.bedAssignments.tripId, trip.id)), loadPeople(db, trip.id)]);
  return c.json(rows.map(({ roomId, bedIndex, email }): BedTaken => ({ roomId, bedIndex, person: people.idOf(email)! })));
});

/** Load everything needed to work out held beds for a trip. */
async function holdsFor(db: Db, tripId: string) {
  const [rooms, beds, wishes, people] = await Promise.all([
    db.select().from(t.rooms).where(eq(t.rooms.tripId, tripId)),
    db.select().from(t.bedAssignments).where(eq(t.bedAssignments.tripId, tripId)),
    db.select().from(t.roommateWishes).where(eq(t.roommateWishes.tripId, tripId)),
    db.select({ email: t.participants.email, going: t.participants.going, ladiesRoom: t.participants.ladiesRoom, snores: t.participants.snores }).from(t.participants).where(eq(t.participants.tripId, tripId)),
  ]);
  return bedHolds(rooms, beds, wishes, people);
}

/** Who snores, by email (people who have not answered do not). */
async function snorers(db: Db, tripId: string) {
  const rows = await db.select({ email: t.participants.email }).from(t.participants).where(and(eq(t.participants.tripId, tripId), eq(t.participants.snores, true)));
  const set = new Set(rows.map((r) => r.email));
  return (email: string) => set.has(email);
}

/** Per room, how many sleepers snore and how many do not (no names): the bed picker's snoring / non-snoring marks. */
attendee.get('/room-sleep', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [beds, snores] = await Promise.all([db.select().from(t.bedAssignments).where(eq(t.bedAssignments.tripId, trip.id)), snorers(db, trip.id)]);
  return c.json(roomSleep(beds, snores));
});

/** My seats to Scuol and back, as far as the organisers have assigned them. */
attendee.get('/me/ride', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const me = c.get('user').email;
  const [seats, vehicles, people] = await Promise.all([
    db.select().from(t.seats).where(eq(t.seats.tripId, trip.id)),
    db.select().from(t.vehicles).where(eq(t.vehicles.tripId, trip.id)),
    loadPeople(db, trip.id),
  ]);
  const nameOf = people.nameOf;
  const leg = (direction: 'to' | 'back'): RideLeg | null => {
    const mine = seats.find((s) => s.direction === direction && s.email === me);
    const v = mine && vehicles.find((x) => x.id === mine.vehicleId);
    if (!mine || !v) return null;
    const here = seats.filter((s) => s.direction === direction && s.vehicleId === v.id);
    const driver = here.find((s) => s.isDriver);
    return {
      // An own car is named after its owner as everyone sees them.
      vehicleId: v.ownerEmail ? carIdFor(people, v.ownerEmail) : v.id, name: v.kind === 'car' && v.ownerEmail ? nameOf(v.ownerEmail) : v.name, kind: v.kind, isDriver: mine.isDriver,
      driver: driver ? nameOf(driver.email) : null, others: here.filter((s) => s.email !== me && !s.isDriver).map((s) => nameOf(s.email)),
    };
  };
  const body: MyRide = { to: leg('to'), back: leg('back') };
  return c.json(body);
});

/** Beds held for the roommates people wished for (see services/beds.ts). */
attendee.get('/bed-holds', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [holds, people] = await Promise.all([holdsFor(db, trip.id), loadPeople(db, trip.id)]);
  return c.json(holds.map(({ roomId, bedIndex, forEmail, byEmail }): BedHold => ({ roomId, bedIndex, forPerson: people.idOf(forEmail)!, byPerson: people.idOf(byEmail)! })));
});

/** Who picked me as a roommate or a travel companion, so I see it when I fill in my own answers (person ids). */
attendee.get('/me/wished-by', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const me = c.get('user').email;
  const [rooms, rides, people] = await Promise.all([
    db.select({ email: t.roommateWishes.email }).from(t.roommateWishes).where(and(eq(t.roommateWishes.tripId, trip.id), eq(t.roommateWishes.wishEmail, me))),
    db.select({ email: t.rideWishes.email }).from(t.rideWishes).where(and(eq(t.rideWishes.tripId, trip.id), eq(t.rideWishes.wishEmail, me))),
    loadPeople(db, trip.id),
  ]);
  const ids = (rows: { email: string }[]) => rows.map((r) => people.idOf(r.email)).filter((x): x is string => !!x);
  const body: WishedBy = { roommates: ids(rooms), ride: ids(rides) };
  return c.json(body);
});

attendee.get('/me/roommates', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [rows, people] = await Promise.all([
    db.select().from(t.roommateWishes).where(and(eq(t.roommateWishes.tripId, trip.id), eq(t.roommateWishes.email, c.get('user').email))),
    loadPeople(db, trip.id),
  ]);
  const body: Wishes = { people: rows.map((r) => wishOut(people, r.wishEmail)) };
  return c.json(body);
});

/** Carry office gear: claim free items (or ones I already carry); items not listed are released. */
attendee.put('/me/gear', zValidator('json', gearSchema), async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration_closed' }, 409);
  const p = await findParticipant(db, trip.id, user.email);
  const ids = [...new Set(c.req.valid('json').itemIds)];
  if (ids.length && p?.going !== 'yes') return c.json({ error: 'not_going' }, 409);
  const wanted = ids.length ? await db.select().from(t.gearItems).where(and(eq(t.gearItems.tripId, trip.id), inArray(t.gearItems.id, ids))) : [];
  if (wanted.some((g) => g.carrierEmail && g.carrierEmail !== user.email)) return c.json({ error: 'gear_taken' }, 409);
  await db.batch([
    db.update(t.gearItems).set({ carrierEmail: null }).where(and(eq(t.gearItems.tripId, trip.id), eq(t.gearItems.carrierEmail, user.email))),
    ...(ids.length
      ? [db.update(t.gearItems).set({ carrierEmail: user.email })
          .where(and(eq(t.gearItems.tripId, trip.id), inArray(t.gearItems.id, ids), or(isNull(t.gearItems.carrierEmail), eq(t.gearItems.carrierEmail, user.email))))]
      : []),
  ]);
  return c.json({ itemIds: ids });
});

attendee.get('/me/participant', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const email = c.get('user').email;
  const row = await findParticipant(db, trip.id, email);
  return c.json(row ? toParticipant(row) : emptyParticipant(email));
});

attendee.patch('/me/participant', zValidator('json', participantPatchSchema), async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration_closed' }, 409);
  const patch = c.req.valid('json');
  const van = vanDriverError(await findParticipant(db, trip.id, user.email), patch);
  if (van) return c.json({ error: van }, 400);
  // Moving past the kitchen step needs the required shifts (people going only), the same rule as the questionnaire.
  if (patch.step !== undefined && patch.step > KITCHEN_STEP) {
    const p = await findParticipant(db, trip.id, user.email);
    const going = patch.going !== undefined ? patch.going : p?.going;
    if (going === 'yes' && !hasRequiredShifts(await myShifts(db, trip.id, user.email))) return c.json({ error: 'shifts_required' }, 400);
  }
  return c.json(toParticipant(await saveParticipant(db, trip.id, user.email, patch)));
});

/** Submit: answer "Are you coming?" first; people going also need one cooking and one cleaning shift. */
attendee.post('/me/submit', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration_closed' }, 409);
  const p = await findParticipant(db, trip.id, user.email);
  if (!p?.going) return c.json({ error: 'going_required' }, 400);
  if (p.going === 'yes') {
    const mine = await myShifts(db, trip.id, user.email);
    if (!hasRequiredShifts(mine)) return c.json({ error: 'shifts_required' }, 400);
    // A chef adds the recipe of each meal they cook as chef before submitting.
    if (mine.some((s) => s.role === 'chef')) {
      const meals = await db.select().from(t.meals).where(eq(t.meals.tripId, trip.id));
      if (mealsMissingRecipe(mine, meals).length) return c.json({ error: 'recipe_required' }, 400);
    }
  }
  const now = new Date().toISOString();
  const [row] = await db.update(t.participants).set({ submittedAt: now, updatedAt: now })
    .where(and(eq(t.participants.tripId, trip.id), eq(t.participants.email, user.email))).returning();
  return c.json(toParticipant(row!));
});

/**
 * Start over: delete my answers, shifts, bed, seats, roommate and travel wishes, my own car and the menus I wrote as
 * chef, so the questionnaire starts from scratch. Only the display name (nickname) stays.
 */
attendee.delete('/me/participant', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration_closed' }, 409);
  const id = trip.id;
  const me = user.email;
  const nickname = (await findParticipant(db, id, me))?.nickname ?? null;
  await db.batch([
    db.delete(t.participants).where(and(eq(t.participants.tripId, id), eq(t.participants.email, me))),
    ...(nickname ? [db.insert(t.participants).values({ tripId: id, email: me, nickname })] : []),
    db.delete(t.roommateWishes).where(and(eq(t.roommateWishes.tripId, id), eq(t.roommateWishes.email, me))),
    db.delete(t.rideWishes).where(and(eq(t.rideWishes.tripId, id), eq(t.rideWishes.email, me))),
    ...(await releaseEverything(db, id, me)),
  ]);
  await audit(db, me, 'participant.start_over', 'participant', me);
  return c.json({ ...emptyParticipant(me), nickname });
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
  if (!ok) return c.json({ error: 'registration_closed' }, 409);
  const p = await findParticipant(db, trip.id, user.email);
  if (p?.going !== 'yes') return c.json({ error: 'not_going' }, 409);
  const requested = [...new Map(c.req.valid('json').shifts.map((s) => [s.mealId, s])).values()];
  const [meals, others, mine] = await Promise.all([
    db.select().from(t.meals).where(eq(t.meals.tripId, trip.id)),
    db.select().from(t.shifts).where(and(eq(t.shifts.tripId, trip.id), ne(t.shifts.email, user.email))),
    db.select().from(t.shifts).where(and(eq(t.shifts.tripId, trip.id), eq(t.shifts.email, user.email))),
  ]);
  const error = validateShifts(requested, meals, others, p.arrive);
  if (error) return c.json({ error }, 409);
  // Meals where I stop being the chef lose the menu I wrote.
  const stillChef = new Set(requested.filter((s) => s.role === 'chef').map((s) => s.mealId));
  const leftChef = mine.filter((s) => s.role === 'chef' && !stillChef.has(s.mealId)).map((s) => s.mealId);
  await db.batch([
    db.delete(t.shifts).where(and(eq(t.shifts.tripId, trip.id), eq(t.shifts.email, user.email))),
    ...clearMenus(db, trip.id, leftChef),
    ...requested.map((s) => db.insert(t.shifts).values({ tripId: trip.id, mealId: s.mealId, email: user.email, role: s.role })),
    // Dropping below the required shifts, or becoming the chef of a meal without a recipe, withdraws a submitted registration.
    ...(p.submittedAt && (!hasRequiredShifts(requested) || mealsMissingRecipe(requested, meals).length > 0)
      ? [db.update(t.participants).set({ submittedAt: null }).where(and(eq(t.participants.tripId, trip.id), eq(t.participants.email, user.email)))]
      : []),
  ]);
  return c.json(requested);
});

/**
 * A meal the signed-in person may write the menu and recipe of: while registration is open (managers always), only
 * the meal's chef (or a manager), and never the whole-house clean-up.
 */
async function chefsMeal(db: Db, user: { email: string; isManager: boolean }, mealId: string) {
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return { error: 'registration_closed', status: 409 } as const;
  const where = and(eq(t.meals.tripId, trip.id), eq(t.meals.id, mealId));
  const [meal] = await db.select().from(t.meals).where(where);
  if (!meal || isEverybodyMeal(meal)) return { error: 'not_found', status: 404 } as const;
  if (!user.isManager) {
    const chef = await db.select().from(t.shifts)
      .where(and(eq(t.shifts.tripId, trip.id), eq(t.shifts.mealId, mealId), eq(t.shifts.email, user.email), eq(t.shifts.role, 'chef')));
    if (!chef.length) return { error: 'not_chef', status: 403 } as const;
  }
  return { meal, where };
}

/** The chef of a meal (or a manager) writes its menu. */
attendee.put('/meals/:id/menu', zValidator('json', menuSchema), async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const mealId = c.req.param('id');
  const found = await chefsMeal(db, user, mealId);
  if ('error' in found) return c.json({ error: found.error }, found.status);
  const { meal, where } = found;
  const { menu } = c.req.valid('json');
  if (menu === meal.menu) return c.json({ id: mealId, menu });
  const now = new Date().toISOString();
  // A manager's edit counts as synced; a chef's edit waits for the managers (ingredients are not regenerated).
  await db.update(t.meals).set(user.isManager ? { menu, menuSyncedAt: now } : { menu, menuChangedBy: user.email, menuChangedAt: now }).where(where);
  return c.json({ id: mealId, menu });
});

/** The chef of a meal (or a manager) adds its recipe: a link, or the recipe typed in with its servings. Null removes it. */
attendee.put('/meals/:id/recipe', zValidator('json', recipeSchema, (r, c) => {
  if (!r.success) return c.json({ error: 'recipe_invalid' }, 400);
}), async (c) => {
  const db = c.get('db');
  const found = await chefsMeal(db, c.get('user'), c.req.param('id'));
  if ('error' in found) return c.json({ error: found.error }, found.status);
  const recipe = c.req.valid('json');
  const user = c.get('user');
  const set: Partial<typeof t.meals.$inferInsert> = recipe?.kind === 'link' ? { recipeUrl: recipe.url, recipeText: null, recipeServings: null }
    : recipe?.kind === 'text' ? { recipeUrl: null, recipeText: recipe.text, recipeServings: recipe.servings ?? null }
    : { recipeUrl: null, recipeText: null, recipeServings: null };
  // The name of the dish is the meal's menu (one thing). Removing the recipe removes its name; a recipe sent without a
  // name keeps the one there. A chef's new name waits for the managers like a menu change did; a manager's counts as synced.
  const name = recipe ? recipe.name : '';
  if (name !== undefined && name !== found.meal.menu) {
    const now = new Date().toISOString();
    Object.assign(set, { menu: name }, !name ? { menuChangedBy: null, menuChangedAt: null } : user.isManager ? { menuSyncedAt: now } : { menuChangedBy: user.email, menuChangedAt: now });
  }
  // Without its recipe the meal's chef can no longer be registered: a submitted chef is withdrawn (submit again later).
  const chef = recipe ? undefined : (await db.select().from(t.shifts)
    .where(and(eq(t.shifts.tripId, found.meal.tripId), eq(t.shifts.mealId, found.meal.id), eq(t.shifts.role, 'chef'))))[0];
  await db.batch([
    db.update(t.meals).set(set).where(found.where),
    ...(chef ? [db.update(t.participants).set({ submittedAt: null })
      .where(and(eq(t.participants.tripId, found.meal.tripId), eq(t.participants.email, chef.email)))] : []),
  ]);
  return c.json(recipe);
});

attendee.put('/me/bed', zValidator('json', bedSchema), async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration_closed' }, 409);
  const bed = c.req.valid('json');
  const clear = db.delete(t.bedAssignments).where(and(eq(t.bedAssignments.tripId, trip.id), eq(t.bedAssignments.email, user.email)));
  if (!bed) {
    await clear;
    return c.json(null);
  }
  const p = await findParticipant(db, trip.id, user.email);
  if (p?.going !== 'yes') return c.json({ error: 'not_going' }, 409);
  const room = (await db.select().from(t.rooms).where(and(eq(t.rooms.tripId, trip.id), eq(t.rooms.id, bed.roomId))))[0];
  if (!room || bed.bedIndex >= room.beds + room.extraBeds) return c.json({ error: 'bed_invalid' }, 400);
  if (room.ladiesOnly && !mayUseLadiesRoom(p)) return c.json({ error: 'ladies_only' }, 409);
  const taken = await db.select().from(t.bedAssignments)
    .where(and(eq(t.bedAssignments.tripId, trip.id), eq(t.bedAssignments.roomId, bed.roomId), eq(t.bedAssignments.bedIndex, bed.bedIndex)));
  if (taken[0] && taken[0].email !== user.email) return c.json({ error: 'bed_taken' }, 409);
  const held = (await holdsFor(db, trip.id)).find((h) => h.roomId === bed.roomId && h.bedIndex === bed.bedIndex);
  if (held && held.forEmail !== user.email) return c.json({ error: 'bed_held' }, 409);
  // Snorers and non-snorers sleep apart: the room's other sleepers decide (an empty room fits anyone).
  const others = roomSleep(await db.select().from(t.bedAssignments).where(eq(t.bedAssignments.tripId, trip.id)), await snorers(db, trip.id), user.email);
  if (!fitsRoom(others[bed.roomId], !!p.snores)) return c.json({ error: 'snore_mismatch' }, 409);
  try {
    await db.batch([clear, db.insert(t.bedAssignments).values({ tripId: trip.id, roomId: bed.roomId, bedIndex: bed.bedIndex, email: user.email })]);
  } catch {
    return c.json({ error: 'bed_taken' }, 409); // someone took it a moment ago (primary key on the bed)
  }
  return c.json(bed);
});

/** My travel companion wishes (same shape as roommate wishes): emails of colleagues, or names as typed. */
attendee.get('/me/ridemates', async (c) => {
  const db = c.get('db');
  const trip = await ensureTrip(db);
  const [rows, people] = await Promise.all([
    db.select().from(t.rideWishes).where(and(eq(t.rideWishes.tripId, trip.id), eq(t.rideWishes.email, c.get('user').email))),
    loadPeople(db, trip.id),
  ]);
  const body: Wishes = { people: rows.map((r) => wishOut(people, r.wishEmail)) };
  return c.json(body);
});

attendee.put('/me/ridemates', zValidator('json', ridematesSchema), async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration_closed' }, 409);
  const people = await loadPeople(db, trip.id);
  const emails = [...new Set(c.req.valid('json').map((e) => wishIn(people, e)).filter((e) => e !== user.email))];
  await db.batch([
    db.delete(t.rideWishes).where(and(eq(t.rideWishes.tripId, trip.id), eq(t.rideWishes.email, user.email))),
    ...emails.map((wishEmail) => db.insert(t.rideWishes).values({ tripId: trip.id, email: user.email, wishEmail })),
  ]);
  return c.json({ people: emails.map((e) => wishOut(people, e)) } satisfies Wishes);
});

attendee.put('/me/roommates', zValidator('json', roommatesSchema), async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { trip, ok } = await editable(db, user.isManager);
  if (!ok) return c.json({ error: 'registration_closed' }, 409);
  const people = await loadPeople(db, trip.id);
  const emails = [...new Set(c.req.valid('json').map((e) => wishIn(people, e)).filter((e) => e !== user.email))];
  await db.batch([
    db.delete(t.roommateWishes).where(and(eq(t.roommateWishes.tripId, trip.id), eq(t.roommateWishes.email, user.email))),
    ...emails.map((wishEmail) => db.insert(t.roommateWishes).values({ tripId: trip.id, email: user.email, wishEmail })),
  ]);
  return c.json({ people: emails.map((e) => wishOut(people, e)) } satisfies Wishes);
});
