import { env } from 'cloudflare:workers';
import { expect, it } from 'vitest';
import { backupToR2 } from '../worker/services/backup';
import { call } from './helpers';

it('weekly backup writes every table to the private R2 bucket', async () => {
  await call('/trip', { as: 'a@maptiler.com' });
  const key = await backupToR2(env, new Date('2027-01-04T03:00:00Z'));
  expect(key).toBe('snapshots/2027-01-04.json');
  const obj = await env.BACKUPS.get(key);
  const body = (await obj!.json()) as { tables: Record<string, unknown[]> };
  expect(Object.keys(body.tables)).toContain('participants');
  expect(body.tables.rooms!.length).toBe(13);
});
