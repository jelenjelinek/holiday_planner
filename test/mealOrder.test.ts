import { describe, expect, it } from 'vitest';
import template from '../seed/trip-template.json';
import { byMealOrder } from '../shared/constants';
import { call } from './helpers';

const M = 'manager@maptiler.com';
const meal = (day: string, slot: string) => ({ day, slot });

describe('meal order without times', () => {
  it('sorts by day, then breakfast, lunch, dinner and the house clean-up', () => {
    const shuffled = [meal('Wed', 'Clean'), meal('Mon', 'Dinner'), meal('Sat', 'Dinner'), meal('Mon', 'Breakfast'), meal('Wed', 'Breakfast'), meal('Mon', 'Lunch')];
    expect([...shuffled].sort(byMealOrder).map((m) => `${m.day} ${m.slot}`)).toEqual(
      ['Sat Dinner', 'Mon Breakfast', 'Mon Lunch', 'Mon Dinner', 'Wed Breakfast', 'Wed Clean']);
  });

  it('keeps no meal or van times in the trip template', () => {
    for (const m of template.meals) { expect(m).not.toHaveProperty('time'); expect(m).not.toHaveProperty('cleanTime'); }
    for (const v of template.vehicles) expect(Object.keys(v).filter((k) => k.startsWith('depart'))).toEqual([]);
  });

  it('sends meals in that order and without times, to attendees and managers', async () => {
    const trip = (await call('/trip', { as: M })).json;
    expect(trip.meals.map((m: { id: string }) => m.id)).toEqual(['sat-d', 'sun-b', 'sun-d', 'mon-b', 'mon-l', 'mon-d', 'tue-b', 'tue-d', 'wed-b', 'wed-c']);
    for (const m of trip.meals) { expect(m).not.toHaveProperty('time'); expect(m).not.toHaveProperty('cleanTime'); expect(m).not.toHaveProperty('tripId'); }
    for (const v of trip.vehicles) { expect(v).not.toHaveProperty('departTo'); expect(v).not.toHaveProperty('departBack'); }
    for (const path of ['/kitchen', '/manager/kitchen']) {
      const slots = (await call(path, { as: M })).json.slots;
      expect(slots.map((s: { id: string }) => s.id)).toEqual(trip.meals.map((m: { id: string }) => m.id));
      for (const s of slots) expect(s).not.toHaveProperty('time');
    }
  });

  it('is for the trip of 9 to 13 January 2027 in Scuol', () => {
    expect(template.trip).toMatchObject({ name: 'Company ski holiday 2027', start: '2027-01-09', days: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed'] });
    expect(new Date(`${template.trip.start}T12:00:00Z`).getUTCDay()).toBe(6); // a Saturday
  });
});
