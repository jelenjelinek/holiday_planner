import { byMealOrder } from '../../shared/constants';
import type { KitchenSlot, Meal, Shift } from '../../shared/types';

/**
 * A meal row as the API shows it: without the trip id and the meal times. D1 keeps the NOT NULL `time` and
 * `clean_time` columns (no risky migration); new trips write '' there and nothing reads them.
 */
export const mealOf = <M extends { tripId: string; time: string; cleanTime: string }>({ tripId: _t, time: _a, cleanTime: _b, ...m }: M) => m;

/** The kitchen with people as emails (the API turns them into person ids, services/people.ts kitchenByPerson). */
export interface KitchenByEmail { slots: KitchenSlot[]; missing: { email: string; needs: ('cook' | 'clean')[] }[] }

/** Shift grid per meal and the list of people going who still lack a cooking or a cleaning shift. */
export function buildKitchen(meals: Meal[], shifts: Shift[], goingEmails: string[]): KitchenByEmail {
  const slots: KitchenSlot[] = [...meals].sort(byMealOrder).map((m) => {
    const here = shifts.filter((s) => s.mealId === m.id);
    return {
      ...m,
      chef: here.filter((s) => s.role === 'chef').map((s) => s.email),
      cooks: here.filter((s) => s.role === 'cook').map((s) => s.email),
      cleaners: here.filter((s) => s.role === 'clean').map((s) => s.email),
    };
  });
  const missing = goingEmails
    .map((email) => {
      const mine = shifts.filter((s) => s.email === email);
      const needs: ('cook' | 'clean')[] = [];
      if (!mine.some((s) => s.role === 'chef' || s.role === 'cook')) needs.push('cook');
      if (!mine.some((s) => s.role === 'clean')) needs.push('clean');
      return { email, needs };
    })
    .filter((x) => x.needs.length > 0);
  return { slots, missing };
}
