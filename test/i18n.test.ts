// Both languages carry the same keys (the type check enforces this too) and the same {{placeholders}}, nothing is
// left empty, and every error code the API sends to attendees and managers has a message.
import { describe, expect, it } from 'vitest';
import { cs } from '../src/i18n/cs';
import { en } from '../src/i18n/en';

type Tree = { [k: string]: string | Tree };
const flatten = (tree: Tree, prefix = ''): Record<string, string> =>
  Object.fromEntries(Object.entries(tree).flatMap(([k, v]) =>
    typeof v === 'string' ? [[prefix + k, v]] : Object.entries(flatten(v, `${prefix}${k}.`))));
const placeholders = (s: string) => [...s.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();
const tags = (s: string) => [...s.matchAll(/<(\w+)>/g)].map((m) => m[1]).sort();

const EN = flatten(en as unknown as Tree);
const CS = flatten(cs as unknown as Tree);

describe('i18n', () => {
  it('has the same keys in English and Czech', () => {
    expect(Object.keys(CS).sort()).toEqual(Object.keys(EN).sort());
  });

  it('uses the same {{placeholders}} and <tags> in both languages', () => {
    const diff = Object.keys(EN).filter((k) =>
      JSON.stringify(placeholders(EN[k]!)) !== JSON.stringify(placeholders(CS[k] ?? '')) ||
      JSON.stringify(tags(EN[k]!)) !== JSON.stringify(tags(CS[k] ?? '')));
    expect(diff).toEqual([]);
  });

  it('leaves no string empty', () => {
    expect(Object.keys(EN).filter((k) => !EN[k]!.trim())).toEqual([]);
    expect(Object.keys(CS).filter((k) => !CS[k]!.trim())).toEqual([]);
  });

  it('has a message for every error code a person can meet in the app', () => {
    const codes = [
      // attendee rules (worker/services/participation.ts RuleError)
      'registration_closed', 'going_required', 'shifts_required', 'shift_role_invalid', 'shift_full', 'chef_taken',
      'shift_before_arrival', 'not_going', 'not_chef', 'bed_invalid', 'bed_taken', 'bed_held', 'gear_taken',
      // Wave 1
      'recipe_invalid', 'excel_off', 'excel_busy', 'excel_failed',
      // manager pages and sign-in
      'seat_invalid', 'seat_taken', 'meal_invalid', 'vehicle_invalid', 'owner_drives', 'own_travel', 'menu_invalid',
      'import_empty', 'unauthenticated', 'forbidden',
      // after QA pass 1: a chef's recipe is required
      'recipe_required',
      // Job 17: van driver needs a licence, snorers apart
      'no_licence', 'snore_mismatch', 'ladies_only', 'ladies_room_self_managed', 'snore_override',
      'van_driver_needs_licence',
    ];
    expect(codes.filter((c) => !EN[`errors.${c}`])).toEqual([]);
    expect(codes.filter((c) => !CS[`errors.${c}`])).toEqual([]);
  });
});
