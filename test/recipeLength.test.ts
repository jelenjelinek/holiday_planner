import { describe, expect, it } from 'vitest';
import { isLongRecipe } from '../src/lib/recipeLength';

describe('a long typed recipe (Kitchen unfolds it under the meal\'s row)', () => {
  it('is over 200 characters or more than 4 lines; a short one stays in the Recipe column', () => {
    expect(isLongRecipe('Brown the onions. Add paprika and beef.')).toBe(false);
    expect(isLongRecipe('x'.repeat(200))).toBe(false);
    expect(isLongRecipe('x'.repeat(201))).toBe(true);
    expect(isLongRecipe('1\n2\n3\n4')).toBe(false);
    expect(isLongRecipe('1\n2\n3\n4\n5')).toBe(true);
  });
});
