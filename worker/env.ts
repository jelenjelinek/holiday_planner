import type { DrizzleD1Database } from 'drizzle-orm/d1';
import type * as schema from './db/schema';

/** Bindings and settings from wrangler.jsonc (vars) and `wrangler secret put` (secrets). */
export interface Bindings {
  DB: D1Database;
  ASSETS: Fetcher;
  BACKUPS: R2Bucket;
  AUTH_MODE: string; // 'google' | 'access' | 'dev'
  ALLOWED_EMAIL_DOMAIN: string;
  PUBLIC_BASE_URL: string;
  MANAGER_EMAILS?: string;
  SESSION_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  DEV_USER_EMAIL?: string;
  /** Claude API key for suggested shopping lines; without it the Suggest button is hidden. */
  ANTHROPIC_API_KEY?: string;
  /** "Update my Excel" (all three, or the cron does nothing and the button is disabled): the trip's Google Sheet, */
  GOOGLE_SHEET_ID?: string;
  /** the trip's Drive folder (gets a "version history" subfolder), */
  GOOGLE_DRIVE_FOLDER_ID?: string;
  /** and the service account's JSON key, the whole file. */
  GOOGLE_SERVICE_ACCOUNT_KEY?: string;
}

export interface User {
  email: string;
  name: string;
  picture?: string;
  isManager: boolean;
}

export type Db = DrizzleD1Database<typeof schema>;

export type AppEnv = { Bindings: Bindings; Variables: { user: User; db: Db } };
