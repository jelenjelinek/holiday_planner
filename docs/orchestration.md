# Orchestration: how the work is split across Claude Code sessions

The app is finished by several Claude Code sessions working in parallel. One of them, **HQ**, plans and reviews; the
others (workstreams) build. The owner talks mostly to HQ. This file is HQ's standing instructions and every
workstream's ground rules. It describes process only: no names, emails, links to private documents or IDs.

## Roles

| Session | Does | Does not |
|---|---|---|
| **HQ** | Turns the owner's instructions into briefs, starts workstream sessions, answers their questions, reviews their branches, keeps this file and `docs/roadmap.md` current | Write app code itself |
| **Application** | Features in `src/pages`, `src/api`, `src/lib`, `worker/`, `shared/`, `migrations/`, `seed/`, all i18n strings | Change the palette or ornaments |
| **Design** | Theme, buttons, layout, sgraffito scenes, vehicle drawings; mockups for approval | Wire screens into routes or the API |
| **QA** | Tests in `test/`, `npm run check`, browser runs as attendee and as manager; reports findings to HQ | Fix product code (it reports instead) |
| **Release** | Deploy checklist, secrets and bindings list, migrations, smoke tests on production | Deploy without the owner's yes |
| **Presentation** | The deck, kept outside git in the main checkout | Touch the repo |

## File ownership

| Area | Owner |
|---|---|
| `src/theme/`, `src/components/sgraffito/`, `src/pages/manager/VehicleArt.tsx`, `docs/design.md` | Design |
| `src/i18n/en.ts`, `src/i18n/cs.ts` | Application (Design hands over the strings it needs) |
| Everything else in `src/`, `worker/`, `shared/`, `migrations/`, `seed/` | Application |
| `test/` | QA (Application adds tests for its own features too) |
| `wrangler.jsonc`, `docs/cloudflare-setup.md` | Release (Application may change routes and bindings, in coordination) |

If a job needs a file owned by another workstream, HQ sequences the two jobs; two sessions never edit the same file at
the same time.

## How work flows

1. Each workstream session runs in **its own git worktree**, on a branch cut from `main`.
2. One job = one branch = one pull request into `main`. `npm run check` passes before the PR is opened.
3. HQ reviews the diff (not only the session's report) and asks the owner. **The owner approves every merge.**
4. **The owner approves every production deploy.**
5. Design shows a mockup (an artifact or a screenshot) and gets the owner's approval before Application builds the
   screen.
6. QA findings go to HQ, which turns them into jobs for the owning workstream.
7. The rules in `CLAUDE.md` apply to every session (no personal data in the repo, i18n in both languages, theme
   tokens only, D1 limits, additive migrations).

Kept outside git, in the main checkout only: the presentation, reference images of vehicles, the invite list
(`.xlsx`). Third-party images are references only; the app draws its own.

## Plan (CW48–CW50, 2026)

**Wave 0 (Sat 28 Nov).** Commit the questionnaire work, PR into `main`, start HQ.

**Wave 1, design and product (Sat 28 Nov – Tue 1 Dec, noon)**
- Application first: serve the app from the root path (`/`) instead of `/holiday`, from one shared constant (router
  basename, assets base path, API base path, cookies, sign-in redirect, `PUBLIC_BASE_URL`). Home:
  `skiing.maptiler.dev`. The old address is dropped.
- Design: buttons with the size and proportions of the primary buttons on maptiler.com, in the Engadin palette; layout
  pass; crossroads and outro scenes in the house style of the presentation; vehicle drawings.
- Application: kitchen step cannot be finished without one cooking and one cleaning shift (UI and API); chef recipe
  input; crossroads and outro wired in; "Update my Excel" built but off until its secrets exist.
- QA: tests for the above; pre-production run.

**Wave 2, auth and deploy (Tue 1 Dec, afternoon, with a colleague)**
- Cloudflare Zero Trust Access in front of the app, sign-in with company Google accounts (`AUTH_MODE=access`).
- Google service account with access to the trip's Shared Drive folder.
- First deploy with registration closed, then production tests. Fresh database: create the trip, import the invite
  list through the Employees page.

**Wave 3 (Thu 3 – Fri 4 Dec).** Redeploy with the remaining product work; the manager opens registration.

**Wave 4 (CW50).** Drive sync on; chef step 2.

## Product decisions

- **Crossroads** after sign-in, on every visit: the main door leads to the questionnaire (or My Trip once submitted);
  the side door leads to the manager pages. Attendees see the side door locked and greyed out, labelled
  "Organisers". The server decides access (`MANAGER_EMAILS`), never the door.
- **Outro**: after submitting the registration, a fade to a house scene, then My Trip.
- The app's own login page is not shown in production (Access shows its own); no design work on it.
- **Vehicles**: two passenger vans with 2 + 3 + 3 seats; one cargo van with 2 + 3 seats and a large cargo area (a
  new vehicle type); every car 2 + 2.
- **Chefs**: step 1, during registration, the chef adds a recipe link or types the recipe with its number of
  servings. Step 2, after registration closes, the Kitchen page lists chefs with recipe, head count for the meal and
  a status (contacted, amounts agreed), with a prefilled email; the manager agrees amounts with each chef.
- **Excel**: one workbook (Attendees, Rooms, Transport, Kitchen, Shopping, Gear) built on the server and written into
  the trip's Google Sheet in Drive through the Sheets API. Hourly cron plus the manager's **"Update my Excel"** button
  (cs: "Aktualizovat můj Excel"), rate-limited. Only when the data changed: the sheet is first copied into a
  "version history" subfolder; copies older than 48 hours are deleted. Sheet ID, folder ID and service-account key
  are secrets. The separate `.xlsx` downloads on the manager pages are removed; the employee import stays.
- Registration stays closed after deploy until the manager opens it from the Overview.
