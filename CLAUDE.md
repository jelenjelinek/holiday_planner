# Holiday Planner: working notes for Claude Code

Developed by one person with Claude Code. Production only (no staging). The repo is **public**.

Work is split across several sessions (HQ plus workstreams): see `docs/orchestration.md` for roles, file ownership and the plan.

## Commands
- `npm run dev`: app + API at http://localhost:5173/ (Worker runs in workerd, local D1 in `.wrangler/`)
- `npm run check`: `tsc -b` + `vitest run` + `vite build`. Run it before every commit.
- `npm run db:generate` after changing `worker/db/schema.ts`, then `npm run db:migrate:local`
- `npm run cf-typegen` after changing `wrangler.jsonc`

## Layout
- `src/`: React app (served at the root `/`; the path comes from `APP_BASE_PATH` in `shared/constants.ts`; TanStack Query, react-i18next, react-bootstrap)
- `worker/`: Cloudflare Worker. Hono app with base path `/api` (`API_BASE_PATH`); `routes/` (HTTP), `services/` (pure logic, unit-tested), `auth/`, `db/schema.ts`
- `shared/`: constants, zod schemas and API types used by both sides. API inputs are validated with these schemas.
- `seed/trip-template.json`: rooms, meals + ingredients, vans, gear, places. A new trip is created from it.
- `migrations/`: generated SQL, applied with wrangler. Never edit an applied migration; add a new one.
- `test/`: vitest in the Workers runtime (`@cloudflare/vitest-plugin`), D1 migrated per test file.
- `prototype/`: the original single-file prototype, the reference for UI and behaviour.

## Rules
- **No personal data in the repo.** No real names or emails in code, tests, fixtures, seeds, docs or commit messages. Use `@example.com` or obviously fake `@maptiler.com` addresses in tests. `*.xlsx`, `*.csv` and dumps stay out of git.
- Managers come from the `MANAGER_EMAILS` secret; anyone with a verified `@maptiler.com` Google account may sign in.
- The UI is English only. Every user-facing string goes through i18n (`t('…')`) with its text in `src/i18n/en.ts`. Names of people still sort the Czech way (Č after C, Ch after H): `NAME_COLLATION` in `src/lib/names.ts`, `'cs'` collators in `worker/`.
- Desktop-only UI. Use react-bootstrap components and the theme tokens; no ad-hoc colours. MapTiler tokens (`src/theme/_maptiler-tokens.scss`) give type, radii and spacing; Bootstrap theme colours (`$primary`, `$success`, …) and all surfaces come from the palette in `src/theme/_engadin-tokens.scss`: five families only (white, very light grey, dark grey, blue, purple), raw values only as `$p-*`. Use the Bootstrap variants (`primary`, `outline-primary`, `success`, …) and role tokens, never raw hex values.
- Engadin sgraffito ornaments (rosettes, wave bands, plaques, the login facade) live in `src/components/sgraffito/` and `src/theme/_sgraffito.scss`. See `docs/design.md`.
- Writes need the `x-holiday-planner: 1` header (CSRF guard); `src/api/client.ts` adds it.
- Attendee writes are allowed only while registration is open; managers can always write. Keep the API and UI rules in sync.
- Excel parsing and exports run in the browser; the Worker only speaks JSON (Workers CPU limits).
- D1: no interactive transactions, use `db.batch([...])`; at most 100 bound parameters per statement, so chunk bulk inserts.
- Migrations must be additive-safe: deploy applies them to production before the new code goes live.
- Maps: `@maptiler/sdk` (pinned), created once per component in a ref, removed on unmount. Styles: `MapStyle.WINTER` for Scuol, `STREETS`/`DATAVIZ` for routes.
