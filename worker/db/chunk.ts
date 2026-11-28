import { getTableColumns, type Table } from 'drizzle-orm';

/** D1 allows at most 100 bound parameters per statement. */
export const D1_MAX_PARAMS = 100;

/**
 * Splits rows for a multi-row insert into `table` so no statement exceeds D1's parameter limit.
 * Sized by the table's full column count, an upper bound on the parameters each row can bind.
 */
export function chunkRows<T>(table: Table, rows: T[]): T[][] {
  const size = Math.max(1, Math.floor(D1_MAX_PARAMS / Object.keys(getTableColumns(table)).length));
  const chunks: T[][] = [];
  for (let i = 0; i < rows.length; i += size) chunks.push(rows.slice(i, i + size));
  return chunks;
}
