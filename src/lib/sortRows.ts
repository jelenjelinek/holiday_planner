import { NAME_COLLATION } from './names';

/** Sorting a manager table by one column. */
export type SortDir = 'asc' | 'desc';

/**
 * Rows sorted by a column's value (click again: reversed). A null value (not answered) goes last either way; ties
 * keep name order. Numbers compare as numbers, text by Czech collation (names are mostly Czech).
 */
export function sortRows<T>(rows: T[], value: (r: T) => string | number | null, dir: SortDir, name: (r: T) => string): T[] {
  const coll = new Intl.Collator(NAME_COLLATION, { sensitivity: 'base', numeric: true });
  const cmp = (a: string | number, b: string | number) => (typeof a === 'number' && typeof b === 'number' ? a - b : coll.compare(String(a), String(b)));
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = value(a), vb = value(b);
    if (va == null || vb == null) return va == null && vb == null ? coll.compare(name(a), name(b)) : va == null ? 1 : -1;
    return sign * cmp(va, vb) || coll.compare(name(a), name(b));
  });
}

/** The next sort after clicking a column title: a new column sorts ascending, the same one flips. */
export const nextSort = <C,>(cur: { col: C; dir: SortDir }, col: C): { col: C; dir: SortDir } => ({ col, dir: cur.col === col && cur.dir === 'asc' ? 'desc' : 'asc' });
