# Architecture

```
Browser (desktop)                         Cloudflare (maptiler.com zone)
┌───────────────────────────┐            ┌──────────────────────────────────────────────┐
│ React app  /holiday/*     │──HTML/JS──▶│ Worker "holiday-planner"                     │
│  - questionnaire, my trip │            │  route labs.maptiler.com/holiday(/*)         │
│  - manager pages          │──JSON────▶ │  ├─ Static Assets (the built React app)      │
│  - xlsx import/export     │ /holiday/api│  └─ Hono API /holiday/api/*                 │
│  - MapTiler SDK maps ─────┼──tiles──▶ MapTiler Cloud (key restricted to labs origin)  │
└───────────────────────────┘            │       ├─ D1 "holiday-planner" (SQLite)       │
         ▲   Sign in with Google         │       └─ R2 "holiday-planner-backups" (cron)  │
         └────── accounts.google.com ◀───┴──────────────────────────────────────────────┘
```

The rest of labs.maptiler.com stays on GitHub Pages; the Worker routes take only `/holiday` and `/holiday/*`.

## Request flow
- Navigations under `/holiday/*` are answered by Static Assets with `index.html` (SPA fallback); React Router handles the path.
- `/holiday/api/*` always runs the Worker first (`run_worker_first`). Hono middleware order: secure headers → DB → `requireUser` → CSRF header check → routes; `/manager/*` adds `requireManager`.

## Sign-in
`AUTH_MODE` (wrangler var) selects how the Worker identifies the user:

| Mode | How | When |
|---|---|---|
| `google` (default) | Our own OpenID Connect flow: `/api/auth/login` → Google → `/api/auth/callback`. PKCE + signed state cookie. The ID token is verified (signature, issuer, audience, expiry), `email_verified` must be true and `hd` must be `maptiler.com`. Then a signed 14-day session cookie (`hp_session`, HttpOnly, Secure, SameSite=Lax, path `/holiday`). | Works without paid Cloudflare Zero Trust seats. Needs a Google OAuth client in MapTiler's Workspace. |
| `access` | Cloudflare Zero Trust Access in front of the route does the Google login; the Worker verifies `Cf-Access-Jwt-Assertion` against the team's JWKS and `ACCESS_AUD`. | If MapTiler already has enough Zero Trust seats (free plan stops at 50 users). |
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
React 19, react-router (basename `/holiday`), TanStack Query for API state, react-i18next (CZ/EN, choice stored in
localStorage), react-bootstrap compiled with MapTiler's Bootstrap variables (`src/theme`). Fonts: Ubuntu (headings, buttons)
and Open Sans (text), self-hosted with Czech glyphs. Maps: `@maptiler/sdk` (winter style), loaded lazily to keep the first
page small. Excel import and export run in the browser (`read-excel-file`, `write-excel-file`).

## Deploy
GitHub Actions on push to `main`: type check, tests and build, then `wrangler d1 migrations apply --remote`, then
`wrangler deploy`. Production only. See [cloudflare-setup.md](cloudflare-setup.md).

## Security notes
- Domain check happens on the server (the `hd` login hint alone is not trusted).
- No `*.workers.dev` or preview URLs; the app is reachable only on labs.maptiler.com.
- State-changing requests need the `x-holiday-planner: 1` header and a SameSite=Lax cookie.
- Inputs are validated with zod (`shared/schema.ts`); unknown fields are rejected.
- Business rules live on the server (`worker/services/participation.ts`): shift capacity, one chef per meal, no shift
  before arrival, cook + clean shift required to submit, ladies-only rooms; changing "going" withdraws a submission and
  "not going" frees bed, shifts, seats and own car. Errors come back as codes (`{ error: "shift_full" }`) that the app translates.

### Accepted risks
- **Shared origin.** The app lives on labs.maptiler.com next to other GitHub Pages content, so a script on another labs
  page could call the API as the signed-in user. Acceptable for an internal tool whose labs pages MapTiler controls;
  a dedicated subdomain (e.g. holiday.labs.maptiler.com) would remove it.
- **Stateless 14-day sessions.** Sign-out deletes the cookie, but a copied cookie stays valid until it expires and a
  person who leaves MapTiler keeps access for up to 14 days. Shorten `SESSION_DAYS` or store sessions in D1 if needed.
