import { describe, expect, it } from 'vitest';
import { hasRequiredShifts, validateShifts } from '../worker/services/participation';

const meals = [
  { id: 'sat-d', day: 'Sat', needCook: 2, needClean: 1 },
  { id: 'wed-c', day: 'Wed', needCook: 0, needClean: 10 },
];

describe('validateShifts', () => {
  it('accepts a free slot', () => {
    expect(validateShifts([{ mealId: 'sat-d', role: 'cook' }], meals, [], 'Sat')).toBeNull();
  });
  it('rejects roles a meal does not have', () => {
    expect(validateShifts([{ mealId: 'wed-c', role: 'cook' }], meals, [], 'Sat')).toBe('shift_role_invalid');
    expect(validateShifts([{ mealId: 'nope', role: 'clean' }], meals, [], 'Sat')).toBe('shift_role_invalid');
  });
  it('rejects full slots; one cooking place is always the chef\'s, so a chef never takes a helper place', () => {
    const others = [{ mealId: 'sat-d', role: 'chef' }, { mealId: 'sat-d', role: 'cook' }, { mealId: 'sat-d', role: 'clean' }];
    expect(validateShifts([{ mealId: 'sat-d', role: 'cook' }], meals, others, 'Sat')).toBe('shift_full');
    expect(validateShifts([{ mealId: 'sat-d', role: 'clean' }], meals, others, 'Sat')).toBe('shift_full');
    // sat-d cooks 2: the chef and one helper. A chef alone leaves the helper place free, a helper leaves the chef's.
    expect(validateShifts([{ mealId: 'sat-d', role: 'cook' }], meals, [{ mealId: 'sat-d', role: 'chef' }], 'Sat')).toBeNull();
    expect(validateShifts([{ mealId: 'sat-d', role: 'chef' }], meals, [{ mealId: 'sat-d', role: 'cook' }], 'Sat')).toBeNull();
  });
  it('allows one chef per meal', () => {
    expect(validateShifts([{ mealId: 'sat-d', role: 'chef' }], meals, [{ mealId: 'sat-d', role: 'chef' }], 'Sat')).toBe('chef_taken');
  });
  it('does not let anyone sign up for the whole-house clean-up (everybody does it)', () => {
    const cleanUp = [{ id: 'wed-c', day: 'Wed', slot: 'Clean', needCook: 0, needClean: 10 }];
    expect(validateShifts([{ mealId: 'wed-c', role: 'clean' }], cleanUp, [], 'Sat')).toBe('shift_role_invalid');
  });
  it('rejects shifts before the person arrives', () => {
    expect(validateShifts([{ mealId: 'sat-d', role: 'cook' }], meals, [], 'Sun')).toBe('shift_before_arrival');
    expect(validateShifts([{ mealId: 'sat-d', role: 'cook' }], meals, [], 'own')).toBeNull();
  });
});

describe('hasRequiredShifts', () => {
  it('needs a cooking (chef or cook) and a cleaning shift', () => {
    expect(hasRequiredShifts([{ role: 'chef' }, { role: 'clean' }])).toBe(true);
    expect(hasRequiredShifts([{ role: 'cook' }])).toBe(false);
    expect(hasRequiredShifts([{ role: 'clean' }])).toBe(false);
  });
});
