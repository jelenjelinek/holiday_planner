import { byMealTime } from '../../shared/constants';
import type { KitchenSlot, Meal, Shift } from '../../shared/types';

/** The kitchen with people as emails (the API turns them into person ids, services/people.ts kitchenByPerson). */
export interface KitchenByEmail { slots: KitchenSlot[]; missing: { email: string; needs: ('cook' | 'clean')[] }[] }

/** Shift grid per meal and the list of people going who still lack a cooking or a cleaning shift. */
export function buildKitchen(meals: Meal[], shifts: Shift[], goingEmails: string[]): KitchenByEmail {
  const slots: KitchenSlot[] = [...meals].sort(byMealTime).map((m) => {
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
