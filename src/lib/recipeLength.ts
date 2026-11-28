/** A typed recipe too long to read in the Recipe column: over 200 characters or more than 4 lines. */
export const isLongRecipe = (text: string) => text.length > 200 || text.split('\n').length > 4;
