import { arrivalIndex, dayIndex } from '../../shared/constants';
import type { ShoppingRow } from '../../shared/types';

interface MealIn { id: string; day: string; baseServings: number }
interface IngredientIn { mealId: string; item: string; qty: number; unit: string; shop: string }
interface PersonIn { going: string | null; arrive: string | null; depart: string | null }
interface ExtraIn { item: string; qty: number; unit: string; shop: string }

/** How many people eat a meal: everyone going who has arrived by that day and not left before it. */
export const servingsFor = (meal: MealIn, people: PersonIn[]): number => eatersOf(meal, people).length;

/** The people who eat a meal (see servingsFor). */
export function eatersOf<P extends PersonIn>(meal: Pick<MealIn, 'day'>, people: P[]): P[] {
  const d = dayIndex(meal.day);
  return people.filter((p) => {
    if (p.going !== 'yes') return false;
    const a = arrivalIndex(p.arrive);
    const leave = p.depart && p.depart !== 'own' ? dayIndex(p.depart) : Number.POSITIVE_INFINITY;
    return a <= d && d <= leave;
  });
}

const round = (q: number) => Math.ceil(q * 10 - 1e-9) / 10;

/**
 * Shopping list grouped by shop: meal ingredients scaled from baseServings to the real head count
 * (or the template base while nobody has registered yet), plus the extras list, summed per item+unit.
 */
export function buildShoppingList(meals: MealIn[], ingredients: IngredientIn[], people: PersonIn[], extras: ExtraIn[]): ShoppingRow[] {
  const anyone = people.some((p) => p.going === 'yes');
  const factor = new Map(meals.map((m) => [m.id, anyone ? servingsFor(m, people) / (m.baseServings || 1) : 1]));
  const rows = new Map<string, ShoppingRow>();
  const add = (shop: string, item: string, unit: string, qty: number, mealId?: string) => {
    const key = `${shop}\u0000${item.toLowerCase()}\u0000${unit}`;
    const r = rows.get(key) ?? { shop, item, unit, qty: 0, mealIds: [] };
    r.qty += qty;
    if (mealId && !r.mealIds.includes(mealId)) r.mealIds.push(mealId);
    rows.set(key, r);
  };
  for (const i of ingredients) add(i.shop, i.item, i.unit, i.qty * (factor.get(i.mealId) ?? 1), i.mealId);
  for (const x of extras) add(x.shop, x.item, x.unit, x.qty);
  return [...rows.values()]
    .map((r) => ({ ...r, qty: round(r.qty) }))
    .sort((a, b) => a.shop.localeCompare(b.shop) || a.item.localeCompare(b.item));
}

interface LineIn { mealId: string; line: number; item: string; qty: number | null; unit: string; shop: string }

/**
 * A meal's shopping list as text: the text the managers saved, or (never saved yet) the older shopping lines, one per
 * row ("Rice 4 kg (CZ)"). The lines stay in their table, unused once a text is saved.
 */
export function shoppingTextOf(meal: { id: string; shoppingText: string | null }, lines: LineIn[]): { text: string; fromLines: boolean } {
  if (meal.shoppingText != null) return { text: meal.shoppingText, fromLines: false };
  const rows = lines.filter((l) => l.mealId === meal.id && (l.item || l.qty != null)).sort((a, b) => a.line - b.line)
    .map((l) => [l.item, [l.qty ?? '', l.unit].filter((x) => x !== '').join(' '), l.shop && `(${l.shop})`].filter(Boolean).join(' '));
  return { text: rows.join('\n'), fromLines: rows.length > 0 };
}
