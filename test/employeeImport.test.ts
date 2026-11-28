import { describe, expect, it } from 'vitest';
import { call } from './helpers';

// Generated, obviously fake people (public repo).
const M = 'manager@maptiler.com';
const people = (n: number, nick = 'Nick') => Array.from({ length: n }, (_, i) => ({
  email: `test-${i + 1}@maptiler.com`, firstName: `Testname${i + 1}`, lastName: `Sample${i + 1}`, nickname: `${nick}${i + 1}`,
}));
const imp = (employees: object[]) => call('/manager/employees/import', { as: M, method: 'POST', body: { employees } });
const list = async () => (await call('/manager/employees', { as: M })).json as { email: string; nickname: string | null; active: boolean }[];

describe('a realistic employee import', () => {
  it('imports 200 people (beyond D1\'s 100 parameters per statement) and re-imports them', async () => {
    expect(await imp(people(200))).toMatchObject({ status: 200, json: { imported: 200, skipped: 0, deactivated: 0 } });
    let rows = await list();
    expect(rows).toHaveLength(200);
    expect(rows.every((r) => r.active)).toBe(true);
    expect(rows.find((r) => r.email === 'test-200@maptiler.com')?.nickname).toBe('Nick200');

    // Re-import: updates everyone still listed and deactivates the 50 who are gone.
    expect(await imp(people(150, 'Again'))).toMatchObject({ status: 200, json: { imported: 150, deactivated: 50 } });
    rows = await list();
    expect(rows).toHaveLength(200);
    expect(rows.filter((r) => r.active)).toHaveLength(150);
    expect(rows.find((r) => r.email === 'test-150@maptiler.com')).toMatchObject({ nickname: 'Again150', active: true });
    expect(rows.find((r) => r.email === 'test-151@maptiler.com')?.active).toBe(false);
  });
});
