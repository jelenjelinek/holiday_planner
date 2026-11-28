import type { TFunction } from 'i18next';

// Texts that come from seed/trip-template.json (stored in English in the database), shown in the UI language.
// Keyed by the template's ids; anything not listed (or renamed later) shows as stored.
export const gearName = (t: TFunction, g: { id: string; name: string }) => t(`seed.gear.${g.id}`, { defaultValue: g.name });
/** A rented van's name; own cars are named after their owner elsewhere. */
export const vanName = (t: TFunction, v: { id: string; name: string }) => t(`seed.vehicles.${v.id}`, { defaultValue: v.name });
/** The planned dish of a meal everybody does together (the whole-house clean-up). */
export const dishText = (t: TFunction, m: { id: string; dish: string }) => t(`seed.dish.${m.id}`, { defaultValue: m.dish });
