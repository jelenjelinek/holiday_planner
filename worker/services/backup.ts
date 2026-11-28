import type { Bindings } from '../env';

/** Every table in worker/db/schema.ts. A new table must be added here: test/backup.test.ts fails until it is. */
export const TABLES = [
  'trips', 'employees', 'participants', 'rooms', 'bed_assignments', 'roommate_wishes', 'ride_wishes', 'meals', 'meal_ingredients',
  'shifts', 'vehicles', 'seats', 'gear_items', 'shopping_extras', 'shopping_lines', 'excel_sync', 'app_secrets', 'audit_log',
];

/** Weekly cron: full JSON snapshot of every table into the private R2 bucket (D1 Time Travel covers the last days). */
export async function backupToR2(env: Bindings, now = new Date()) {
  const snapshot: Record<string, unknown[]> = {};
  for (const table of TABLES) {
    const { results } = await env.DB.prepare(`SELECT * FROM ${table}`).all();
    snapshot[table] = results;
  }
  const key = `snapshots/${now.toISOString().slice(0, 10)}.json`;
  await env.BACKUPS.put(key, JSON.stringify({ takenAt: now.toISOString(), tables: snapshot }), {
    httpMetadata: { contentType: 'application/json' },
  });
  return key;
}
