import { describe, expect, it } from 'vitest';
import { buildShoppingList, servingsFor } from '../worker/services/shopping';

const meals = [{ id: 'sat-d', day: 'Sat', baseServings: 10 }, { id: 'tue-d', day: 'Tue', baseServings: 10 }];
const ings = [
  { mealId: 'sat-d', item: 'Onions', qty: 2, unit: 'kg', shop: 'CH' },
  { mealId: 'tue-d', item: 'Onions', qty: 1, unit: 'kg', shop: 'CH' },
];
const yes = (arrive: string, depart = 'Wed') => ({ going: 'yes', arrive, depart });

describe('shopping list', () => {
  it('counts only people present on the meal day', () => {
    const people = [yes('Sat'), yes('Sun'), yes('Sat', 'Mon'), { going: 'no', arrive: 'Sat', depart: 'Wed' }];
    expect(servingsFor(meals[0]!, people)).toBe(2);
    expect(servingsFor(meals[1]!, people)).toBe(2);
  });
  it('counts people arriving on their own from the first day', () => {
    expect(servingsFor(meals[0]!, [yes('own'), yes('Sun')])).toBe(1);
  });
  it('scales ingredients to the head count and merges the same item', () => {
    const people = Array.from({ length: 5 }, () => yes('Sat'));
    const list = buildShoppingList(meals, ings, people, [{ item: 'onions', qty: 0.5, unit: 'kg', shop: 'CH' }]);
    expect(list).toEqual([{ shop: 'CH', item: 'Onions', unit: 'kg', qty: 2, mealIds: ['sat-d', 'tue-d'] }]);
  });
  it('uses template quantities while nobody is registered', () => {
    expect(buildShoppingList(meals, ings, [], [])[0]!.qty).toBe(3);
  });
});
