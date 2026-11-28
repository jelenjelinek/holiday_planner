# Holiday Planner

Planning app for the MapTiler company ski holiday (home base Brno, destination Scuol, Switzerland).
Served at **https://skiing.maptiler.dev** for MapTiler employees (Sign in with Google, `@maptiler.com` only).

| Part | What |
|---|---|
| Attendees | Step-by-step questionnaire, *My trip* page (ride, room, kitchen shifts, map) |
| Managers | Overview, attendees, employee list import (.xlsx), transport, kitchen shifts, rooms, activities, shopping lists, "Update my Excel" (the trip's Google Sheet) |
| Stack | React 19 + Vite + react-bootstrap (MapTiler theme) · Cloudflare Worker (Hono) + D1 · MapTiler SDK |

## Quick start (local)

```bash
npm install
cp .dev.vars.example .dev.vars        # local sign-in without Google
cp .env.example .env.local            # optional: MapTiler key for maps
npm run db:migrate:local
npm run dev                           # http://localhost:5173/
```

`npm run check` runs type checks, tests and a production build.

## Docs

- [docs/architecture.md](docs/architecture.md): how the pieces fit together
- [docs/data-model.md](docs/data-model.md): tables and rules
- [docs/cloudflare-setup.md](docs/cloudflare-setup.md): one-time setup for Cloudflare, Google sign-in, MapTiler key, GitHub
- [docs/roadmap.md](docs/roadmap.md): V1 scope and what is built
- [docs/design.md](docs/design.md): the Engadin sgraffito design layer (motifs, tokens, components)
- [CLAUDE.md](CLAUDE.md): working conventions for development with Claude Code
- `prototype/scuol-planner.html`: the clickable prototype the app is built from (demo data is made up)

## Privacy

This repository is public. Real people's data lives only in the production database. Never commit spreadsheets, exports,
database dumps or `.dev.vars`; `.gitignore` blocks the common cases. Manager emails are a secret (`MANAGER_EMAILS`), not code.
