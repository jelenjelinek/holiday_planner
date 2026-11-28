// "Update my Excel": writes the managers' workbook into the trip's Google Sheet. Runs from the hourly cron and from the
// manager's button. Writes only when the data changed (hash of the values); before writing, the sheet is copied into a
// "version history" folder inside the trip's Drive folder, and copies older than 48 hours are removed (to the trash).
// Without all three secrets nothing runs and the button is shown disabled.
import { and, eq, isNull, lte, or } from 'drizzle-orm';
import type { ExcelStatus } from '../../shared/types';
import * as t from '../db/schema';
import type { Bindings, Db } from '../env';
import { FOLDER_MIME, Google, googleAccessToken, parseServiceAccountKey, type ServiceAccountKey } from './google';
import { ensureTrip } from './trip';
import { buildWorkbook, loadWorkbookData, workbookHash } from './workbook';

/** Secret names (values are never in the repo). */
export const EXCEL_SECRETS = ['GOOGLE_SHEET_ID', 'GOOGLE_DRIVE_FOLDER_ID', 'GOOGLE_SERVICE_ACCOUNT_KEY'] as const;
export const HISTORY_FOLDER = 'version history';
/** Copies of the sheet older than this are removed. */
export const HISTORY_KEEP_MS = 48 * 3600_000;
/** Runs closer together than this are refused (the button) or skipped (the cron). */
export const EXCEL_MIN_GAP_MS = 60_000;
const ROW_ID = 'sheet';

export interface ExcelConfig { sheetId: string; folderId: string; key: ServiceAccountKey }

/** The Drive sync settings, or null while any secret is missing (or the key is not a service-account key). */
export function excelConfig(env: Pick<Bindings, (typeof EXCEL_SECRETS)[number]>): ExcelConfig | null {
  const sheetId = env.GOOGLE_SHEET_ID?.trim();
  const folderId = env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  const key = parseServiceAccountKey(env.GOOGLE_SERVICE_ACCOUNT_KEY);
  return sheetId && folderId && key ? { sheetId, folderId, key } : null;
}

export type SyncOutcome = 'written' | 'unchanged' | 'busy' | 'off' | 'failed';

export async function excelStatus(env: Bindings, db: Db): Promise<ExcelStatus> {
  const config = excelConfig(env);
  const row = (await db.select().from(t.excelSync).where(eq(t.excelSync.id, ROW_ID)))[0];
  return {
    enabled: !!config,
    sheetUrl: config ? `https://docs.google.com/spreadsheets/d/${encodeURIComponent(config.sheetId)}/edit` : null,
    lastWrittenAt: row?.lastWrittenAt ?? null,
    lastCheckedAt: row?.lastCheckedAt ?? null,
    lastError: row?.lastError ?? null,
  };
}

/**
 * Takes the run slot: true unless another run started less than EXCEL_MIN_GAP_MS ago. One conditional UPDATE, so two
 * managers clicking at once (or the cron with a click) cannot both run.
 */
async function claim(db: Db, now: Date): Promise<boolean> {
  await db.insert(t.excelSync).values({ id: ROW_ID }).onConflictDoNothing();
  const cutoff = new Date(now.getTime() - EXCEL_MIN_GAP_MS).toISOString();
  const got = await db.update(t.excelSync).set({ lastAttemptAt: now.toISOString() })
    .where(and(eq(t.excelSync.id, ROW_ID), or(isNull(t.excelSync.lastAttemptAt), lte(t.excelSync.lastAttemptAt, cutoff))))
    .returning({ id: t.excelSync.id });
  return got.length > 0;
}

const stamp = (d: Date) => d.toISOString().slice(0, 16).replace('T', ' ');

/** The "version history" folder inside the trip's folder, created on first use. */
async function historyFolder(g: Google, folderId: string): Promise<string> {
  const found = await g.listFiles(folderId, `mimeType = '${FOLDER_MIME}' and name = '${HISTORY_FOLDER}'`);
  return found[0]?.id ?? g.createFolder(folderId, HISTORY_FOLDER);
}

/** Moves copies older than 48 hours to the trash; returns how many. */
export async function pruneHistory(g: Google, historyId: string, now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - HISTORY_KEEP_MS).toISOString();
  const old = await g.listFiles(historyId, `createdTime < '${cutoff}'`);
  // Drive filters by date already; check again so a wrong answer can never remove a newer copy.
  const remove = old.filter((f) => f.createdTime && f.createdTime < cutoff);
  for (const f of remove) await g.trashFile(f.id);
  return remove.length;
}

/** One run (cron or button). Never throws: failures are stored for the managers to see and returned as 'failed'. */
export async function syncExcel(env: Bindings, db: Db, now = new Date()): Promise<SyncOutcome> {
  const config = excelConfig(env);
  if (!config) return 'off';
  if (!(await claim(db, now))) return 'busy';
  const at = now.toISOString();
  try {
    const trip = await ensureTrip(db);
    const tabs = buildWorkbook(await loadWorkbookData(db, trip.id));
    const hash = await workbookHash(tabs);
    const row = (await db.select().from(t.excelSync).where(eq(t.excelSync.id, ROW_ID)))[0];
    const g = new Google(await googleAccessToken(config.key, undefined, now));
    const history = await historyFolder(g, config.folderId);
    let outcome: SyncOutcome = 'unchanged';
    if (row?.lastHash !== hash) {
      // Keep the sheet as it was before this write (and before any hand edits are overwritten).
      await g.copyFile(config.sheetId, history, `Holiday Planner ${stamp(now)} UTC`);
      const existing = await g.tabTitles(config.sheetId);
      await g.addTabs(config.sheetId, tabs.map((x) => x.title).filter((title) => !existing.includes(title)));
      await g.writeTabs(config.sheetId, tabs);
      outcome = 'written';
    }
    await pruneHistory(g, history, now);
    await db.update(t.excelSync).set({
      lastHash: hash, lastCheckedAt: at, lastError: null, ...(outcome === 'written' ? { lastWrittenAt: at } : {}),
    }).where(eq(t.excelSync.id, ROW_ID));
    return outcome;
  } catch (e) {
    const message = (e instanceof Error ? e.message : String(e)).slice(0, 200);
    console.error('excel sync', message);
    await db.update(t.excelSync).set({ lastError: message, lastCheckedAt: at }).where(eq(t.excelSync.id, ROW_ID));
    return 'failed';
  }
}
