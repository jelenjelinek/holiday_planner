// Database schema (Cloudflare D1 / SQLite) defined with Drizzle.
// After changing this file run `npm run db:generate` to create a new SQL migration in ./migrations.
import { sql } from 'drizzle-orm';
import { integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { VEHICLE_KINDS } from '../../shared/constants';

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;
const bool = (name: string) => integer(name, { mode: 'boolean' });
const jsonList = (name: string) => text(name, { mode: 'json' }).$type<string[]>();

/** One row per yearly trip. V1 runs a single trip; next year's trip is created from seed/trip-template.json. */
export const trips = sqliteTable('trips', {
  id: text('id').primaryKey(), // e.g. "2027"
  name: text('name').notNull(),
  place: text('place').notNull(),
  startDate: text('start_date').notNull(), // ISO date of the first day
  days: jsonList('days').notNull(),
  registrationOpens: text('registration_opens').notNull(),
  registrationCloses: text('registration_closes').notNull(),
  registrationOverride: text('registration_override', { enum: ['open', 'closed'] }),
  createdAt: text('created_at').notNull().default(now),
});

/** Invite list, imported by a manager from the employee .xlsx. Re-import deactivates people no longer listed. */
export const employees = sqliteTable('employees', {
  email: text('email').primaryKey(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  /** What the app calls this person everywhere (from the list's Nickname column; a manager can correct it). */
  nickname: text('nickname'),
  active: bool('active').notNull().default(true),
  importedAt: text('imported_at').notNull().default(now),
});

/** One attendee's questionnaire answers for a trip. Created on first save. */
export const participants = sqliteTable(
  'participants',
  {
    tripId: text('trip_id').notNull().references(() => trips.id),
    email: text('email').notNull(),
    nickname: text('nickname'),
    going: text('going', { enum: ['yes', 'maybe', 'no'] }),
    arrive: text('arrive'),
    depart: text('depart'), // day code or "own"
    activities: jsonList('activities').notNull().default(sql`'[]'`),
    activityOther: text('activity_other'), // what else, when "other" is ticked
    skipass: bool('skipass'), // legacy yes/no, replaced by skipass_days; kept so migrations stay additive
    skipassDays: integer('skipass_days'), // ski pass from MapTiler: 0, 1 or 2 days
    homePlace: text('home_place'),
    homeLon: real('home_lon'),
    homeLat: real('home_lat'),
    travelMode: text('travel_mode', { enum: ['ride', 'car'] }),
    carSeats: integer('car_seats'),
    roofBox: bool('roof_box').notNull().default(false),
    licence: bool('licence'),
    vanDriver: bool('van_driver').notNull().default(false),
    diet: jsonList('diet').notNull().default(sql`'[]'`),
    allergy: text('allergy').notNull().default(''),
    drinks: jsonList('drinks').notNull().default(sql`'[]'`),
    ladiesRoom: bool('ladies_room'),
    snores: bool('snores').notNull().default(false),
    gearNote: text('gear_note').notNull().default(''),
    step: integer('step').notNull().default(0),
    submittedAt: text('submitted_at'),
    updatedAt: text('updated_at').notNull().default(now),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.email] })],
);

export const rooms = sqliteTable(
  'rooms',
  {
    tripId: text('trip_id').notNull().references(() => trips.id),
    id: text('id').notNull(),
    name: text('name').notNull(),
    building: text('building').notNull(),
    floor: text('floor').notNull(),
    beds: integer('beds').notNull(),
    extraBeds: integer('extra_beds').notNull().default(0),
    ladiesOnly: bool('ladies_only').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.id] })],
);

export const bedAssignments = sqliteTable(
  'bed_assignments',
  {
    tripId: text('trip_id').notNull(),
    roomId: text('room_id').notNull(),
    bedIndex: integer('bed_index').notNull(),
    email: text('email').notNull(),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.roomId, t.bedIndex] }), uniqueIndex('bed_one_per_person').on(t.tripId, t.email)],
);

export const roommateWishes = sqliteTable(
  'roommate_wishes',
  {
    tripId: text('trip_id').notNull(),
    email: text('email').notNull(),
    wishEmail: text('wish_email').notNull(),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.email, t.wishEmail] })],
);

/** Colleagues someone would like to travel with (same car or van); an email, or a name as typed. */
export const rideWishes = sqliteTable(
  'ride_wishes',
  {
    tripId: text('trip_id').notNull(),
    email: text('email').notNull(),
    wishEmail: text('wish_email').notNull(),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.email, t.wishEmail] })],
);

export const meals = sqliteTable(
  'meals',
  {
    tripId: text('trip_id').notNull().references(() => trips.id),
    id: text('id').notNull(), // e.g. "sun-d"
    day: text('day').notNull(),
    slot: text('slot').notNull(), // Breakfast | Lunch | Dinner | Clean
    // Unused: the app keeps no meal times (they change too often). NOT NULL, so new trips write ''; kept to avoid a
    // table-rebuild migration. Meals sort by day and slot (byMealOrder).
    time: text('time').notNull(),
    cleanTime: text('clean_time').notNull(),
    dish: text('dish').notNull(), // planned dish from the template (managers, shopping list)
    // The chef's menu, blank until the chef writes it. A chef's edit is flagged for the managers, who sort out the
    // ingredients with the chef and mark it synced (ingredients are never regenerated from the menu).
    menu: text('menu').notNull().default(''),
    menuChangedBy: text('menu_changed_by'),
    menuChangedAt: text('menu_changed_at'),
    menuSyncedAt: text('menu_synced_at'),
    // The chef's recipe, also the chef's own (cleared with the menu): a link, or a typed recipe with its servings.
    recipeUrl: text('recipe_url'),
    recipeText: text('recipe_text'),
    recipeServings: integer('recipe_servings'),
    // The managers' shopping list for the meal, free text (null: never saved; older shopping_lines then stand in).
    shoppingText: text('shopping_text'),
    needCook: integer('need_cook').notNull(),
    needClean: integer('need_clean').notNull(),
    baseServings: integer('base_servings').notNull(),
    vegetarianOption: bool('vegetarian_option').notNull().default(false),
    veganOption: bool('vegan_option').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.id] })],
);

/** Ingredients per meal, scaled from baseServings to the real head count in the shopping list. */
export const mealIngredients = sqliteTable(
  'meal_ingredients',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tripId: text('trip_id').notNull(),
    mealId: text('meal_id').notNull(),
    item: text('item').notNull(),
    qty: real('qty').notNull(),
    unit: text('unit').notNull(),
    shop: text('shop').notNull(),
  },
  (t) => [uniqueIndex('ingredient_once').on(t.tripId, t.mealId, t.item, t.unit)],
);

/** Kitchen shifts. A chef also counts as a cook. Everyone going must have one cook and one clean shift. */
export const shifts = sqliteTable(
  'shifts',
  {
    tripId: text('trip_id').notNull(),
    mealId: text('meal_id').notNull(),
    email: text('email').notNull(),
    role: text('role', { enum: ['chef', 'cook', 'clean'] }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.mealId, t.email] })],
);

/** Rented vans (from the template) and attendees' own cars (kind = car, ownerEmail set). */
export const vehicles = sqliteTable(
  'vehicles',
  {
    tripId: text('trip_id').notNull(),
    id: text('id').notNull(),
    kind: text('kind', { enum: VEHICLE_KINDS }).notNull(),
    name: text('name').notNull(),
    seats: integer('seats').notNull(),
    ownerEmail: text('owner_email'),
    fromPlace: text('from_place').notNull(),
    // Unused: no departure times in the app ('' for new trips); a van departs from its area (from_place).
    departTo: text('depart_to').notNull().default(''),
    departBack: text('depart_back').notNull().default(''),
    note: text('note').notNull().default(''),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.id] })],
);

/** Who sits in which vehicle, per direction. One seat per person per direction. */
export const seats = sqliteTable(
  'seats',
  {
    tripId: text('trip_id').notNull(),
    direction: text('direction', { enum: ['to', 'back'] }).notNull(),
    email: text('email').notNull(),
    vehicleId: text('vehicle_id').notNull(),
    isDriver: bool('is_driver').notNull().default(false),
    /** Which seat: 0 is the driver's, then front to back, left to right. Null on rows from before seat numbers. */
    seatIndex: integer('seat_index'),
  },
  // One person per seat: also stops two managers filling the same seat (or a vehicle past its size) at once.
  (t) => [primaryKey({ columns: [t.tripId, t.direction, t.email] }), uniqueIndex('seat_once').on(t.tripId, t.direction, t.vehicleId, t.seatIndex)],
);

/** Things to bring from the Brno or Swiss office, and who carries them. */
export const gearItems = sqliteTable(
  'gear_items',
  {
    tripId: text('trip_id').notNull(),
    id: text('id').notNull(),
    name: text('name').notNull(),
    source: text('source', { enum: ['brno', 'swiss'] }).notNull(),
    carrierEmail: text('carrier_email'),
    atHouse: bool('at_house').notNull().default(false),
    backHome: bool('back_home').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.id] })],
);

/** Shopping not tied to a meal (coffee, drinks, snacks, toilet paper). */
/** Shopping for a chef's menu: 10 numbered lines per meal, typed in by the managers on the Shopping page. */
export const shoppingLines = sqliteTable(
  'shopping_lines',
  {
    tripId: text('trip_id').notNull(),
    mealId: text('meal_id').notNull(),
    line: integer('line').notNull(),
    item: text('item').notNull().default(''),
    qty: real('qty'),
    unit: text('unit').notNull().default(''),
    shop: text('shop').notNull().default(''),
    updatedAt: text('updated_at').notNull().default(now),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.mealId, t.line] })],
);

export const shoppingExtras = sqliteTable(
  'shopping_extras',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tripId: text('trip_id').notNull(),
    item: text('item').notNull(),
    qty: real('qty').notNull(),
    unit: text('unit').notNull(),
    shop: text('shop').notNull(),
    buyerEmail: text('buyer_email'),
    bought: bool('bought').notNull().default(false),
  },
  (t) => [uniqueIndex('extra_once').on(t.tripId, t.item, t.unit)],
);

/** Who changed what. Kept with the data (retention: indefinite). */
export const auditLog = sqliteTable('audit_log', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  at: text('at').notNull().default(now),
  actor: text('actor').notNull(),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  entityId: text('entity_id'),
  data: text('data', { mode: 'json' }),
});

/**
 * "Update my Excel": one row ('sheet') remembering the last write into the trip's Google Sheet. The hash of the
 * workbook written last means a run writes (and keeps a version-history copy) only when the data changed;
 * lastAttemptAt rate-limits runs (the manager's button and the hourly cron).
 */
export const excelSync = sqliteTable('excel_sync', {
  id: text('id').primaryKey(),
  lastHash: text('last_hash'),
  lastAttemptAt: text('last_attempt_at'),
  lastWrittenAt: text('last_written_at'),
  lastCheckedAt: text('last_checked_at'),
  lastError: text('last_error'),
});

/**
 * Values the Worker generates once and keeps (never in the repo), e.g. 'person-ids': the key that turns emails into
 * the opaque person ids attendees see instead of their colleagues' emails.
 */
export const appSecrets = sqliteTable('app_secrets', {
  name: text('name').primaryKey(),
  value: text('value').notNull(),
});
