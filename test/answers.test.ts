import { describe, expect, it } from 'vitest';
import { participantPatchSchema } from '../shared/schema';

describe('diet and activities answers', () => {
  it('accepts no diet, an older explicit "none", or diets, but not "none" mixed with a diet', () => {
    expect(participantPatchSchema.safeParse({ diet: [] }).success).toBe(true);
    expect(participantPatchSchema.safeParse({ diet: ['none'] }).success).toBe(true);
    expect(participantPatchSchema.safeParse({ diet: ['vegan', 'nofish'] }).success).toBe(true);
    expect(participantPatchSchema.safeParse({ diet: ['none', 'vegan'] }).success).toBe(false);
  });
  it('accepts long walks as an activity', () => {
    expect(participantPatchSchema.safeParse({ activities: ['walk', 'ski'] }).success).toBe(true);
  });
});

describe('roommate wishes', () => {
  it('accept person ids, colleague emails or typed names, within the limits', async () => {
    const { ridematesSchema, roommatesSchema } = await import('../shared/schema');
    expect(roommatesSchema.parse({ emails: ['Echo.Tester@MapTiler.com', '  Colleague from Brno '] })).toEqual(['Echo.Tester@MapTiler.com', 'Colleague from Brno']);
    expect(roommatesSchema.parse({ people: ['pAbc', 'Someone'] })).toEqual(['pAbc', 'Someone']);
    // Roommates: up to everyone else in the biggest room (9); travel companions: up to 4.
    expect(roommatesSchema.safeParse({ people: Array.from({ length: 9 }, (_, i) => `p${i}`) }).success).toBe(true);
    expect(roommatesSchema.safeParse({ people: Array.from({ length: 10 }, (_, i) => `p${i}`) }).success).toBe(false);
    expect(ridematesSchema.safeParse({ emails: ['a', 'b', 'c', 'd'] }).success).toBe(true);
    expect(ridematesSchema.safeParse({ emails: ['a', 'b', 'c', 'd', 'e'] }).success).toBe(false);
    expect(roommatesSchema.safeParse({ emails: [''] }).success).toBe(false);
  });
});

describe('food restrictions', () => {
  it('counts nothing ticked (or an older explicit "none") as without restrictions', async () => {
    const { withoutRestrictions } = await import('../shared/constants');
    expect(withoutRestrictions([])).toBe(true);
    expect(withoutRestrictions(['none'])).toBe(true);
    expect(withoutRestrictions(['vegan'])).toBe(false);
  });
});

describe('trip year in the title', () => {
  it('uses the start date, or the coming winter before sign-in', async () => {
    const { tripYear } = await import('../src/lib/tripYear');
    expect(tripYear('2027-01-09')).toBe(2027);
    expect(tripYear(null, new Date('2026-11-26'))).toBe(2027);
    expect(tripYear(null, new Date('2027-01-05'))).toBe(2027);
  });
});

describe('own car seats', () => {
  it('allows at most 6 seats including the driver', () => {
    expect(participantPatchSchema.safeParse({ carSeats: 4 }).success).toBe(true); // 1+3, the most a personal car has
    expect(participantPatchSchema.safeParse({ carSeats: 5 }).success).toBe(false);
  });
});
