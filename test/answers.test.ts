import { describe, expect, it } from 'vitest';
import { participantPatchSchema } from '../shared/schema';

describe('diet and activities answers', () => {
  it('"Without restrictions" is optional and cannot be combined with a diet', () => {
    expect(participantPatchSchema.safeParse({ diet: [] }).success).toBe(true);
    expect(participantPatchSchema.safeParse({ diet: ['none'] }).success).toBe(true);
    expect(participantPatchSchema.safeParse({ diet: ['vegan', 'nofish'] }).success).toBe(true);
    expect(participantPatchSchema.safeParse({ diet: ['none', 'vegan'] }).success).toBe(false);
  });
  it('accepts long walks as an activity', () => {
    expect(participantPatchSchema.safeParse({ activities: ['walk', 'ski'] }).success).toBe(true);
  });
});
