import { z } from 'zod';
import { ACTIVITIES, ACTIVITY_OTHER_MAX, ARRIVE, DAYS, DIET_NONE, DIETS, DRINKS, GOING, MAX_RIDEMATES, MAX_ROOMMATES, SHIFT_ROLES, SKIPASS_DAYS, TRAVEL_MODES, MAX_CAR_SEATS } from './constants';

const email = z.string().trim().toLowerCase().email().max(200);

/** Fields an attendee can change on their own registration. Every field is optional (partial save per step). */
export const participantPatchSchema = z
  .object({
    nickname: z.string().trim().max(60).nullable(),
    going: z.enum(GOING).nullable(),
    arrive: z.enum(ARRIVE).nullable(),
    depart: z.union([z.enum(DAYS), z.literal('own')]).nullable(),
    activities: z.array(z.enum(ACTIVITIES)).max(ACTIVITIES.length),
    activityOther: z.string().trim().max(ACTIVITY_OTHER_MAX).nullable(),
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

/** Longest shopping list a manager can write for one meal (free text). */
export const SHOPPING_TEXT_MAX = 4000;
/** A meal's shopping list, written or pasted by a manager (empty: cleared). */
export const shoppingTextSchema = z.object({ text: z.string().max(SHOPPING_TEXT_MAX).transform((s) => s.trimEnd()) }).strict();

/** Longest typed recipe and largest number of servings a chef can enter. */
export const RECIPE_MAX_TEXT = 4000;
export const RECIPE_MAX_SERVINGS = 200;
/** Longest recipe name (the dish, e.g. "Goulash with dumplings"). */
export const RECIPE_MAX_NAME = 200;
const recipeName = z.string().trim().max(RECIPE_MAX_NAME).optional();
/** "www.example.com/x" -> "https://www.example.com/x"; anything that already has a scheme is left as it is. */
const withScheme = (v: unknown) => {
  if (typeof v !== 'string') return v;
  const s = v.trim();
  return s && !/^[a-z][a-z0-9+.-]*:/i.test(s) ? `https://${s}` : s;
};
/**
 * The chef's recipe for their meal (step 1 of the chef workflow, during registration): either a link to a recipe,
 * or the recipe typed in with the number of servings it makes, each with an optional name of the dish. The menu and
 * the recipe are one thing: the name is stored as the meal's `menu`. Null removes the recipe and its name.
 */
export const recipeSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('link'),
    // A web address; one typed without a scheme ("www.example.com/goulash") gets https://. Only http(s) links.
    url: z.preprocess(withScheme, z.string().max(508).url().refine((u) => /^https?:\/\//i.test(u), 'recipe_url_invalid')),
    name: recipeName,
  }).strict(),
  z.object({
    kind: z.literal('text'),
    // Ingredients with amounts; the amounts are scaled once the head count is known, so servings are optional
    // (older recipes have them).
    text: z.string().trim().min(1).max(RECIPE_MAX_TEXT),
    servings: z.number().int().min(1).max(RECIPE_MAX_SERVINGS).optional(),
    name: recipeName,
  }).strict(),
]).nullable();
export type Recipe = NonNullable<z.infer<typeof recipeSchema>>;

type RecipeColumns = { recipeUrl?: string | null; recipeText?: string | null; recipeServings?: number | null; menu?: string | null };
const withName = <R extends object>(r: R, menu?: string | null) => (menu?.trim() ? { ...r, name: menu.trim() } : r);

/** A meal's recipe columns as a Recipe (with its name, the meal's menu, when there is one), or null without one. */
export function recipeOf(m: RecipeColumns): Recipe | null {
  if (m.recipeUrl) return withName({ kind: 'link' as const, url: m.recipeUrl }, m.menu);
  if (m.recipeText) return withName({ kind: 'text' as const, text: m.recipeText, ...(m.recipeServings ? { servings: m.recipeServings } : {}) }, m.menu);
  return null;
}

/**
 * A short title for a chef's recipe: its name, else the link's site, else the first line of the typed recipe; the
 * stored menu of older entries without a recipe counts too. Empty when there is nothing.
 */
export function recipeTitle(m: RecipeColumns): string {
  const r = recipeOf(m);
  if (r?.name) return r.name;
  if (m.menu?.trim()) return m.menu.trim();
  if (r?.kind === 'link') { try { return new URL(r.url).hostname; } catch { return r.url; } }
  if (r?.kind === 'text') return r.text.split('\n')[0]!.slice(0, 80);
  return '';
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

export const shiftsSchema = z.object({
  shifts: z.array(z.object({ mealId: z.string().max(40), role: z.enum(SHIFT_ROLES) })).max(10),
});

export const bedSchema = z.object({ roomId: z.string().max(40), bedIndex: z.number().int().min(0).max(20) }).nullable();
/**
 * A manager places someone (person id, or email) in a bed, or (bed null) takes them out of theirs. `confirm`: go ahead
 * although it puts a snorer among non-snorers or the other way round (the first try answers 409 snore_override).
 */
export const managerBedSchema = z.object({ person: z.string().min(1).max(320), bed: bedSchema, confirm: z.boolean().optional() }).strict();

/**
 * Roommate or travel-companion wishes: person ids from People (a typed name that matched one colleague), or names as
 * typed (kept for the organisers, not linked). Older clients sent `emails`; emails are still accepted.
 */
const wishEntry = z.string().trim().min(1).max(80);
const wishesSchema = (max: number) => z.union([
  z.object({ people: z.array(wishEntry).max(max) }).strict(),
  z.object({ emails: z.array(wishEntry).max(max) }).strict(),
]).transform((v) => ('people' in v ? v.people : v.emails));
export const roommatesSchema = wishesSchema(MAX_ROOMMATES);
export const ridematesSchema = wishesSchema(MAX_RIDEMATES);

export const gearSchema = z.object({ itemIds: z.array(z.string().max(40)).max(30) });

export const employeeImportSchema = z.object({
  employees: z
    // nickname: from the file's Nickname column (blank: none). Left out (a file without that column): kept as it is.
    .array(z.object({ email, firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().max(80), nickname: z.string().trim().max(60).nullable().optional() }))
    .min(1)
    .max(2000),
});
export type EmployeeImport = z.infer<typeof employeeImportSchema>;

export const tripSettingsSchema = z
  .object({
    registrationOpens: z.string().datetime({ offset: true }),
    registrationCloses: z.string().datetime({ offset: true }),
    registrationOverride: z.enum(['open', 'closed']).nullable(),
  })
  .partial()
  .strict();
