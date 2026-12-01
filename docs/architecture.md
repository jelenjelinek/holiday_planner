# Architecture

```
Browser (desktop)                         Cloudflare (maptiler.dev zone)
┌───────────────────────────┐            ┌──────────────────────────────────────────────┐
│ React app  /*             │──HTML/JS──▶│ Worker "holiday-planner"                     │
│  - questionnaire, my trip │            │  custom domain skiing.maptiler.dev           │
│  - manager pages          │──JSON────▶ │  ├─ Static Assets (the built React app)      │
│  - xlsx import            │ /api       │  └─ Hono API /api/*                          │
│  - MapTiler SDK maps ─────┼──tiles──▶ MapTiler Cloud (key restricted to app origin)   │
└───────────────────────────┘            │       ├─ D1 "holiday-planner" (SQLite)       │
         ▲  Cloudflare Access (Google)   │       └─ R2 "holiday-planner-backups" (cron)  │
         └── <team>.cloudflareaccess.com ◀┴──────────────────────────────────────────────┘
```

The Worker owns the whole host `skiing.maptiler.dev` (a Worker custom domain). The app's path is `APP_BASE_PATH` in
`shared/constants.ts` (empty: the root); Vite's base, the router basename, the API base path (`API_BASE_PATH`), cookie
paths and sign-in redirects derive from it, and `test/config.test.ts` checks that `wrangler.jsonc` matches.

## Request flow
- Navigations to any other path are answered by Static Assets with `index.html` (SPA fallback); React Router handles the path.
- `/api/*` always runs the Worker first (`run_worker_first`); an unknown API path gets the API's JSON 404, never the app. Hono middleware order: secure headers → DB → `requireUser` → CSRF header check → routes; `/manager/*` adds `requireManager`.

## Sign-in
`AUTH_MODE` (wrangler var) selects how the Worker identifies the user. Production runs behind Cloudflare Zero Trust
Access (`access`); our own Google sign-in (`google`) is the fallback if Access is ever taken away; `dev` is local only.

| Mode | How | When |
|---|---|---|
| `access` (production) | Cloudflare Zero Trust Access in front of the whole host does the Google login (company accounts only) and forwards every request with `Cf-Access-Jwt-Assertion`. The Worker verifies it (`worker/auth/access.ts`): RS256 signature against the team's keys (`https://<ACCESS_TEAM_DOMAIN>/cdn-cgi/access/certs`), audience `ACCESS_AUD` (the Access application's AUD tag), issuer the team domain, expiry; then the company domain. The app's own login page is never shown: a 401 (`access_required`) shows "Sign in again", which reloads through Access. Sign-out goes to `/cdn-cgi/access/logout`. | Production. Needs the `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` secrets; without them every request is refused. |
| `google` (fallback) | Our own OpenID Connect flow: `/api/auth/login` → Google → `/api/auth/callback`. PKCE + signed state cookie. The ID token is verified (signature, issuer, audience, expiry), `email_verified` must be true and `hd` must be `maptiler.com`. Then a signed 14-day session cookie (`hp_session`, HttpOnly, Secure, SameSite=Lax, path `/`). | Fallback without Access (e.g. not enough Zero Trust seats). Needs a Google OAuth client in MapTiler's Workspace and `SESSION_SECRET`. |
| `dev` | Email from a cookie or `DEV_USER_EMAIL`. Refused on any host other than localhost. | Local development and tests. |

Managers: emails in the `MANAGER_EMAILS` secret. Everyone else with a company account is an attendee. The employee list
(imported from .xlsx) is the *invite list* used for "who hasn't registered"; it does not gate sign-in.

## Data
One D1 database, schema in `worker/db/schema.ts` (Drizzle), migrations in `migrations/`. See [data-model.md](data-model.md).
One trip per year: on first use the Worker creates the trip from `seed/trip-template.json` (rooms, meals and ingredients,
vans, office gear, extra shopping). Next year: update the template, create the new trip, code the next iteration.

Retention: kept indefinitely. Safety nets: D1 Time Travel (point-in-time restore, 7 days on Workers Free, 30 on Paid) and a
weekly cron that writes a JSON snapshot of all tables to the private R2 bucket. Backups never go to GitHub (public repo).

## Frontend
React 19, react-router (at the root, `APP_BASE_PATH`), TanStack Query for API state, react-i18next (English only,
strings in `src/i18n/en.ts`), react-bootstrap compiled with MapTiler's Bootstrap variables (`src/theme`). Fonts: Ubuntu (headings, buttons)
and Open Sans (text), self-hosted with Czech glyphs. Maps: `@maptiler/sdk` (winter style), loaded lazily to keep the first
page small. The employee .xlsx import is read in the browser (`read-excel-file`). "Update my Excel" writes the managers'
workbook (Attendees, Rooms, Transport, Kitchen, Shopping, Gear) into the trip's Google Sheet from the Worker as plain
value arrays through the Sheets API, with a Google service account (JWT signed with Web Crypto): hourly by cron and on a
manager's button, only when the data changed, after copying the sheet into a "version history" Drive folder (copies older
than 48 hours go to the trash). See `worker/services/excel.ts`.

## Deploy
Merges to `main` are checked by CI (type check, tests, build). Production deploys run only when someone starts the
**Deploy** workflow by hand (Actions → Deploy → Run workflow, on `main`): it re-runs the checks, applies D1 migrations
(`wrangler d1 migrations apply --remote`), then runs `wrangler deploy`. Production only. Required reviewers on the GitHub
`production` environment are a suggested extra guard (a repo setting). See [cloudflare-setup.md](cloudflare-setup.md).

## Security notes
- Domain check happens on the server in every mode (neither the Access policy nor Google's `hd` login hint alone is trusted).
- No `*.workers.dev` or preview URLs; the app is reachable only on skiing.maptiler.dev.
- State-changing requests need the `x-holiday-planner: 1` header and a SameSite=Lax cookie.
- Inputs are validated with zod (`shared/schema.ts`); unknown fields are rejected.
- Business rules live on the server (`worker/services/participation.ts`): shift capacity, one chef per meal, no shift
  before arrival, cook + clean shift required to submit, ladies-only rooms; changing "going" withdraws a submission and
  "not going" frees bed, shifts, seats and own car. Errors come back as codes (`{ error: "shift_full" }`) that the app translates.

### Accepted risks
- **Stateless 14-day sessions (`google` fallback only).** Sign-out deletes the cookie, but a copied cookie stays valid until it expires and a
  person who leaves MapTiler keeps access for up to 14 days. Shorten `SESSION_DAYS` or store sessions in D1 if needed.
