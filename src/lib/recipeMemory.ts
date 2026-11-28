import type { Recipe } from '../../shared/schema';

// A chef who drops the chef role by mistake loses the recipe on the server (the next chef starts empty). The
// questionnaire keeps the last one in this browser, per meal, and fills it in again if the chef picks the meal again.
const keyOf = (mealId: string) => `hp-recipe:${mealId}`;

export interface RememberedRecipe { name: string; recipe: Recipe | null }

export function rememberRecipe(mealId: string, value: RememberedRecipe) {
  try { localStorage.setItem(keyOf(mealId), JSON.stringify(value)); } catch { /* storage off: nothing to remember */ }
}

export function recalledRecipe(mealId: string): RememberedRecipe | null {
  try {
    const raw = localStorage.getItem(keyOf(mealId));
    return raw ? (JSON.parse(raw) as RememberedRecipe) : null;
  } catch {
    return null;
  }
}

export function forgetRecipe(mealId: string) {
  try { localStorage.removeItem(keyOf(mealId)); } catch { /* nothing */ }
}
