// Values shared by the Worker API and the React app. Labels live in src/i18n.

/**
 * URL path the app is served under, without a trailing slash: '' for the root of the host, or e.g. '/holiday'.
 * Vite's base, the router basename, the API base path, cookie paths and sign-in redirects all derive from it.
 * wrangler.jsonc (assets.base_path, run_worker_first) must match; test/config.test.ts checks that.
 */
export const APP_BASE_PATH = '';
/** The app's root path with a trailing slash ('/', or e.g. '/holiday/'). */
export const APP_ROOT = `${APP_BASE_PATH}/`;
/** Base path of the JSON API ('/api'). */
export const API_BASE_PATH = `${APP_BASE_PATH}/api`;

export const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed'] as const;
export type Day = (typeof DAYS)[number];
export const dayIndex = (d: string) => DAYS.indexOf(d as Day);

/** A day's meal slots in the order they happen (the whole-house clean-up last). */
export const MEAL_SLOTS = ['Breakfast', 'Lunch', 'Dinner', 'Clean'] as const;
const slotIndex = (s: string) => { const i = MEAL_SLOTS.indexOf(s as (typeof MEAL_SLOTS)[number]); return i < 0 ? MEAL_SLOTS.length : i; };

/** Meals in the order they happen: by day, then slot. The app keeps no meal times (they change too often). */
export const byMealOrder = (a: { day: string; slot: string }, b: { day: string; slot: string }) =>
  dayIndex(a.day) - dayIndex(b.day) || slotIndex(a.slot) - slotIndex(b.slot);

/** Answers to "Are you coming?". Older registrations may still hold "maybe", which is no longer offered. */
export const GOING = ['yes', 'no'] as const;
/** Arrival: a day, or "own" (travelling on your own; counted as there from the first day). */
export const ARRIVE = ['Sat', 'Sun', 'own'] as const;
/** Day index a person is there from, for meals and kitchen shifts. Unknown or "own" counts as the first day. */
export const arrivalIndex = (arrive: string | null) => (arrive && arrive !== 'own' ? Math.max(0, dayIndex(arrive)) : 0);
/** Ski pass from MapTiler: number of days (0 = no ski pass). */
export const SKIPASS_DAYS = [0, 1, 2] as const;
export type SkipassDays = (typeof SKIPASS_DAYS)[number];
export const TRAVEL_MODES = ['ride', 'car'] as const;

/**
 * Vehicles: rented passenger vans (2 + 3 + 3 seats), the rented cargo van (2 + 3 seats and a large cargo area) and
 * people's own cars (2 + 2). Vans and the cargo van are the company's: they park in a departure area and are named
 * in the template; a car belongs to its driver.
 */
export const VEHICLE_KINDS = ['van', 'cargo', 'car'] as const;
export type VehicleKind = (typeof VEHICLE_KINDS)[number];
/** A rented van of either kind (not someone's own car). */
export const isCompanyVan = (kind: VehicleKind) => kind !== 'car';

/**
 * Where someone is in registering, the same on every manager page: "not going" is final (submitted or not);
 * otherwise registered once submitted while going, else in progress (an old "maybe" has to be answered again).
 */
export function attendeeStatus(p: { going: string | null; submittedAt: string | null }): 'registered' | 'inProgress' | 'notGoing' {
  if (p.going === 'no') return 'notGoing';
  return p.going === 'yes' && p.submittedAt ? 'registered' : 'inProgress';
}
/**
 * Invitation status (Invitations and Overview): only three. Going = registered (submitted, coming); Not going = said
 * no; Invited = everyone else on the list, including people who have not opened the questionnaire or are half-way.
 */
export type InviteStatus = 'invited' | 'going' | 'notGoing';
export function inviteStatus(p: { going: string | null; submittedAt: string | null } | undefined): InviteStatus {
  if (!p) return 'invited';
  const s = attendeeStatus(p);
  return s === 'registered' ? 'going' : s === 'notGoing' ? 'notGoing' : 'invited';
}
/**
 * Who may take a van's driver seat: people with a driving licence. Own-car drivers have one (the questionnaire does
 * not ask them); a licence that is not answered counts as none.
 */
export const canDrive = (p: { licence: boolean | null; travelMode: string | null }) => p.licence === true || p.travelMode === 'car';
/**
 * A van driver ("I want to drive a rented van") must have a driving licence: someone counts as one only with
 * licence === true, so older answers saved without a licence never show a van driver who cannot drive.
 */
export const isVanDriver = (p: { vanDriver: boolean; licence: boolean | null }) => p.vanDriver && p.licence === true;
/** Seats in an own car, including the driver. */
/** Personal cars: at most 4 seats including the driver (2 front + 2 back on the transport plan). */
export const MAX_CAR_SEATS = 4;
/**
 * What people plan to do. (An "Other" choice with a text existed for a while: answers with it drop it when read, and
 * the participants.activity_other column is no longer used.)
 */
export const ACTIVITIES = ['ski', 'board', 'tour', 'xc', 'skate', 'sledge', 'walk', 'wellness', 'cosy'] as const;
export const DIETS = ['vegetarian', 'vegan', 'nodairy', 'gluten', 'nopork', 'nofish'] as const;
/** Optional explicit answer "Without restrictions". Excludes the diets above; leaving the question empty is also fine. */
export const DIET_NONE = 'none';
/** No food restriction ticked (or an older explicit "none") counts as "Without restrictions". */
export const withoutRestrictions = (diet: string[]) => diet.every((d) => d === DIET_NONE);
export const DRINKS = ['beer', 'white', 'red', 'none'] as const;
export const SHIFT_ROLES = ['chef', 'cook', 'clean'] as const;
/** The whole-house clean-up (slot "Clean") is done by everybody: nobody signs up and it is not anyone's cleaning shift. */
/** True while a chef's menu change has not been synced by a manager. */
export const menuNeedsSync = (m: { menuChangedAt?: string | null; menuSyncedAt?: string | null }) =>
  !!m.menuChangedAt && (!m.menuSyncedAt || m.menuSyncedAt < m.menuChangedAt);
export const isEverybodyMeal = (m: { slot?: string }) => m.slot === 'Clean';
/** Helper places on a cooking crew: one of the meal's cooking places is always the chef's ("Help 0/5" next to a chef). */
export const helpPlaces = (m: { needCook: number }) => Math.max(0, m.needCook - 1);
export type ShiftRole = (typeof SHIFT_ROLES)[number];
/** Where the shopping is done: in Czechia before leaving, or in Switzerland. */
export const SHOPS = ['CZ', 'CH'] as const;
export const GEAR_SOURCES = ['brno', 'swiss'] as const;

/** The questionnaire's steps, in order. `step` on a participant is an index into this list. */
export const QUESTIONNAIRE_STEPS = ['attend', 'travel', 'food', 'sleep', 'gear', 'review'] as const;
export type QuestionnaireStep = (typeof QUESTIONNAIRE_STEPS)[number];
/** The kitchen step (food & kitchen shifts): people going cannot move past it without the required shifts. */
export const KITCHEN_STEP = QUESTIONNAIRE_STEPS.indexOf('food');

/**
 * Roommate wishes: up to everyone else in the biggest room (Champatsch, 8 beds + 2 extra; test/seed.test.ts checks
 * the template). Travel wishes: up to 4 (a car takes 3 passengers, a van row 3).
 */
export const MAX_ROOMMATES = 9;
export const MAX_RIDEMATES = 4;

/** Number of questionnaire questions; drives the progress bar. */
export const QUESTION_COUNT = 15;
