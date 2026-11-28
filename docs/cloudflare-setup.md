# One-time setup

Needs: someone with access to MapTiler's Cloudflare account (the one holding the `maptiler.com` zone), a Google Workspace
admin or a GCP project inside the maptiler.com organisation, and a MapTiler Cloud account.

## 1. Cloudflare
1. `npx wrangler login` (account with the maptiler.com zone).
2. `npx wrangler d1 create holiday-planner` and put the returned `database_id` into `wrangler.jsonc`.
3. `npx wrangler r2 bucket create holiday-planner-backups` (private; R2 must be enabled on the account).
4. Secrets:
   ```bash
   npx wrangler secret put MANAGER_EMAILS      # comma-separated manager emails
   npx wrangler secret put SESSION_SECRET      # random string, 32+ characters
   npx wrangler secret put GOOGLE_CLIENT_ID
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   ```
5. First deploy: `npm run db:migrate:remote && npm run deploy`. The routes `labs.maptiler.com/holiday` and
   `labs.maptiler.com/holiday/*` are created from `wrangler.jsonc`. The rest of labs.maptiler.com stays on GitHub Pages.
6. Check: `https://labs.maptiler.com/holiday/api/health` returns `{"ok":true}`; another labs page still loads.

## 2. Google sign-in (AUTH_MODE = google)
1. Google Cloud console, project inside the maptiler.com organisation → *APIs & Services* → *OAuth consent screen*: type
   **Internal** (only maptiler.com accounts can authorise; no Google review needed).
2. *Credentials* → *Create OAuth client ID* → *Web application*:
   - Authorised JavaScript origin: `https://labs.maptiler.com`
   - Authorised redirect URI: `https://labs.maptiler.com/holiday/api/auth/callback`
3. Store the client ID and secret with `wrangler secret put` (above).

### Alternative: Cloudflare Access (AUTH_MODE = access)
Use this if MapTiler's Zero Trust plan has enough seats (the free plan stops at 50 users).
1. Zero Trust → Access → Applications → *Self-hosted*: destinations `labs.maptiler.com/holiday` **and** `labs.maptiler.com/holiday/*`.
2. Login method: the Google / Google Workspace identity provider only. Policy *Allow*: include *Emails ending in* `@maptiler.com`.
3. Set `"AUTH_MODE": "access"` in `wrangler.jsonc`, then `wrangler secret put ACCESS_TEAM_DOMAIN` (e.g. `team.cloudflareaccess.com`)
   and `ACCESS_AUD` (the application's AUD tag).

## 3. MapTiler key
Create a key in MapTiler Cloud restricted to the HTTP origin `https://labs.maptiler.com` and use a separate key for
`http://localhost:5173`. It is public by nature (it ships in the JS), so keep the origin restriction.
Local: `VITE_MAPTILER_KEY` in `.env.local`. CI: repository variable `VITE_MAPTILER_KEY`.

## 4. GitHub Actions
Repository secrets: `CLOUDFLARE_API_TOKEN` (template *Edit Cloudflare Workers* + *D1 Edit*, scoped to the account and
the maptiler.com zone) and `CLOUDFLARE_ACCOUNT_ID`. Repository variable: `VITE_MAPTILER_KEY`.
Every push to `main` runs checks, applies D1 migrations and deploys. Action logs are public: never print data in them.

## Restore
- Recent mistake: `npx wrangler d1 time-travel restore holiday-planner --timestamp=<ISO time>` (returns a bookmark to undo).
- Older: download a snapshot from the R2 bucket `holiday-planner-backups/snapshots/`.
