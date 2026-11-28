import { z } from 'zod';
import { ACTIVITIES, ARRIVE, DAYS, DIET_NONE, DIETS, DRINKS, GOING, SHIFT_ROLES, SHOPS, SKIPASS_DAYS, TRAVEL_MODES, MAX_CAR_SEATS } from './constants';

const email = z.string().trim().toLowerCase().email().max(200);

/** Fields an attendee can change on their own registration. Every field is optional (partial save per step). */
export const participantPatchSchema = z
  .object({
    nickname: z.string().trim().max(60).nullable(),
    going: z.enum(GOING).nullable(),
    arrive: z.enum(ARRIVE).nullable(),
    depart: z.union([z.enum(DAYS), z.literal('own')]).nullable(),
    activities: z.array(z.enum(ACTIVITIES)).max(ACTIVITIES.length),
    skipassDays: z.union(SKIPASS_DAYS.map((d) => z.literal(d)) as [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>]).nullable(),
    homePlace: z.string().trim().max(120).nullable(),
    homeLon: z.number().min(-180).max(180).nullable(),
    homeLat: z.number().min(-90).max(90).nullable(),
    travelMode: z.enum(TRAVEL_MODES).nullable(),
    carSeats: z.number().int().min(1).max(MAX_CAR_SEATS).nullable(),
    roofBox: z.boolean(),
    licence: z.boolean().nullable(),
    vanDriver: z.boolean(),
    diet: z.array(z.enum([...DIETS, DIET_NONE])).max(DIETS.length)
      .refine((d) => !(d.includes(DIET_NONE) && d.length > 1), 'Without restrictions excludes other diets'),
    allergy: z.string().trim().max(200),
    drinks: z.array(z.enum(DRINKS)).max(DRINKS.length),
    ladiesRoom: z.boolean().nullable(),
    snores: z.boolean(),
    gearNote: z.string().trim().max(300),
    step: z.number().int().min(0).max(10),
  })
  .partial()
  .strict();
export type ParticipantPatch = z.infer<typeof participantPatchSchema>;

/** A manager moves someone into a vehicle seat (or out of any, vehicleId null) for one direction. */
export const seatSchema = z.object({
  direction: z.enum(['to', 'back']),
  email,
  vehicleId: z.string().max(240).nullable(),
  /** 0 is the driver's seat. Null together with vehicleId null. */
  seatIndex: z.number().int().min(0).max(20).nullable(),
}).strict();

/** A manager parks a van in another departure area (a travel group key, e.g. 'praha'). */
export const vehicleAreaSchema = z.object({ area: z.string().min(1).max(40) }).strict();

/** Lines each chef's menu shows on the Shopping page at least; managers can add rows up to SHOPPING_MAX_LINES. */
export const SHOPPING_LINES = 10;
export const SHOPPING_MAX_LINES = 40;
/** One shopping line for a chef's menu (all empty: the line is cleared). */
export const shoppingLineSchema = z.object({
  item: z.string().trim().max(100),
  qty: z.number().min(0).max(100000).nullable(),
  unit: z.string().trim().max(20),
  shop: z.union([z.enum(SHOPS), z.literal('')]),
}).strict();

/** Several lines of one menu saved at once (suggestions a manager keeps); each line number at most once. */
export const shoppingLinesSchema = z.object({
  lines: z.array(shoppingLineSchema.extend({ line: z.number().int().min(0).max(SHOPPING_MAX_LINES - 1) }).strict())
    .min(1).max(SHOPPING_MAX_LINES)
    .refine((ls) => new Set(ls.map((l) => l.line)).size === ls.length, 'line numbers repeat'),
}).strict();

/** Units a suggested line uses (people typing a line may use any unit). */
export const SUGGEST_UNITS = ['g', 'kg', 'ml', 'l', 'pcs', 'pack'] as const;
/**
 * Ask Claude for a menu's ingredients; item names come back in this language. `current` is the menu's list so far
 * (saved and suggested lines): asking again sends it, and Claude returns an improved list.
 */
export const suggestRequestSchema = z.object({
  lang: z.enum(['en', 'cs']),
  current: z.array(shoppingLineSchema).max(SHOPPING_MAX_LINES).default([]),
}).strict();

/** Longest typed recipe and largest number of servings a chef can enter. */
export const RECIPE_MAX_TEXT = 4000;
export const RECIPE_MAX_SERVINGS = 200;
/**
 * The chef's recipe for their meal (step 1 of the chef workflow, during registration): either a link to a recipe,
 * or the recipe typed in with the number of servings it makes. Null removes it.
 */
export const recipeSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('link'),
    url: z.string().trim().max(500).url().refine((u) => /^https?:\/\//i.test(u), 'recipe_url_invalid'),
  }).strict(),
  z.object({
    kind: z.literal('text'),
    text: z.string().trim().min(1).max(RECIPE_MAX_TEXT),
    servings: z.number().int().min(1).max(RECIPE_MAX_SERVINGS),
  }).strict(),
]).nullable();
export type Recipe = NonNullable<z.infer<typeof recipeSchema>>;

/** A meal's recipe columns as a Recipe, or null when the chef has not added one. */
export function recipeOf(m: { recipeUrl?: string | null; recipeText?: string | null; recipeServings?: number | null }): Recipe | null {
  if (m.recipeUrl) return { kind: 'link', url: m.recipeUrl };
  if (m.recipeText && m.recipeServings) return { kind: 'text', text: m.recipeText, servings: m.recipeServings };
  return null;
}

/**
 * Meals a person is chef of that still have no recipe. A chef needs a recipe for each to submit; a submitted chef who
 * loses one (removes it, or takes another meal as chef) is withdrawn until it is added.
 */
export function mealsMissingRecipe<M extends { id: string; recipeUrl?: string | null; recipeText?: string | null; recipeServings?: number | null }>(
  shifts: { mealId: string; role: string }[], meals: M[],
): M[] {
  return shifts.filter((s) => s.role === 'chef').flatMap((s) => meals.filter((m) => m.id === s.mealId && !recipeOf(m)));
}

/** The chef's menu for their meal. */
export const menuSchema = z.object({ menu: z.string().trim().max(200) });

/**
 * Everyone going needs at least one cooking shift (chef or helper) and one cleaning shift: required to finish the
 * kitchen step and to submit. Checked on the server (step saves, submit) and in the questionnaire.
 */
export const requiredShiftsSchema = z.array(z.object({ role: z.enum(SHIFT_ROLES) }))
  .refine((s) => s.some((x) => x.role === 'chef' || x.role === 'cook'), 'shifts_required')
  .refine((s) => s.some((x) => x.role === 'clean'), 'shifts_required');
export const hasRequiredShifts = (shifts: { role: string }[]) => requiredShiftsSchema.safeParse(shifts).success;

/** Most helper or cleaning places a manager can give one meal. */
export const MAX_MEAL_PLACES = 30;
/**
 * A manager changes a meal's kitchen places: cooking helpers (the chef's place comes on top) and cleaners. Never below
 * the places already taken (checked by the route).
 */
export const mealPlacesSchema = z.object({
  helpers: z.number().int().min(0).max(MAX_MEAL_PLACES),
  cleaners: z.number().int().min(0).max(MAX_MEAL_PLACES),
}).partial().strict().refine((v) => v.helpers !== undefined || v.cleaners !== undefined, 'nothing to change');

export const shiftsSchema = z.object({
  shifts: z.array(z.object({ mealId: z.string().max(40), role: z.enum(SHIFT_ROLES) })).max(10),
});

export const bedSchema = z.object({ roomId: z.string().max(40), bedIndex: z.number().int().min(0).max(20) }).nullable();

/**
 * Roommate or travel-companion wishes: person ids from People (a typed name that matched one colleague), or names as
 * typed (kept for the organisers, not linked). Older clients sent `emails`; emails are still accepted.
 */
const wishEntry = z.string().trim().min(1).max(80);
export const roommatesSchema = z.union([
  z.object({ people: z.array(wishEntry).max(4) }).strict(),
  z.object({ emails: z.array(wishEntry).max(4) }).strict(),
]).transform((v) => ('people' in v ? v.people : v.emails));

export const gearSchema = z.object({ itemIds: z.array(z.string().max(40)).max(30) });

export const employeeImportSchema = z.object({
  employees: z
    // nickname: from the file's Nickname column (blank: none). Left out (a file without that column): kept as it is.
    .array(z.object({ email, firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().max(80), nickname: z.string().trim().max(60).nullable().optional() }))
    .min(1)
    .max(2000),
});
export type EmployeeImport = z.infer<typeof employeeImportSchema>;

/** A manager corrects one person's nickname on the employee list (empty: none, the app then uses the first name). */
export const employeeNicknameSchema = z.object({ nickname: z.string().trim().max(60).nullable() }).strict();

export const tripSettingsSchema = z
  .object({
    registrationOpens: z.string().datetime({ offset: true }),
    registrationCloses: z.string().datetime({ offset: true }),
    registrationOverride: z.enum(['open', 'closed']).nullable(),
  })
  .partial()
  .strict();
