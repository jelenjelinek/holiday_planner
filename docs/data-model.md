# Data model

D1 (SQLite). Source of truth: `worker/db/schema.ts`. All trip data is keyed by `trip_id` (e.g. `2027`).

| Table | Key | Purpose |
|---|---|---|
| `trips` | id | Name, place, start date, days, registration window (`opens`, `closes`, manual `override` open/closed) |
| `employees` | email | Invite list from the employee .xlsx (Name, Surname, Nickname, Email). Re-import upserts, updates nicknames when the file has the column, and sets `active = 0` for people no longer listed. `nickname` is what the app calls the person everywhere (worker/services/people.ts) |
| `app_secrets` | name | Values the Worker generates once, e.g. the key for the opaque person ids attendees see instead of emails |
| `participants` | trip, email | Questionnaire answers: attendance (yes/no; older rows may hold maybe), arrival (Sat/Sun/own) and departure (Wed/own), activities, ski pass days (`skipass_days` 0–2; the old yes/no `skipass` column is unused), home place + coordinates, travel mode, car seats, licence, van driver, diet, allergy, drinks, ladies room, snoring, gear note, current step, `submitted_at` |
| `rooms` | trip, id | House layout from the template: building, floor, beds, extra beds, ladies only |
| `bed_assignments` | trip, room, bed | One person per bed, one bed per person (unique trip+email) |
| `roommate_wishes` | trip, email, wish | Up to 4 preferred roommates per person |
| `meals` | trip, id | Day, slot (no times: `time`/`clean_time` are unused, '' for new trips), planned `dish` (template), the name of the chef's recipe (`menu`, blank until given; the menu and the recipe are one thing), cooks/cleaners needed, base servings, veg/vegan option; `menu_changed_by/at` and `menu_synced_at` flag a chef's menu change until a manager has synced the ingredients; the chef's recipe: `recipe_url`, or `recipe_text` with `recipe_servings` (cleared with the menu when the chef leaves) |
| `meal_ingredients` | id | Per meal: item, qty for `base_servings`, unit, shop |
| `shifts` | trip, meal, email | Role `chef` / `cook` / `clean`. A chef counts as a cook |
| `vehicles` | trip, id | Rented vans from the template: passenger vans (`kind = van`, 2 + 3 + 3 seats) and the cargo van (`kind = cargo`, 2 + 3 seats and a large cargo area); own cars (`kind = car`, `owner_email`, 2 + 2); `from_place` is the area a van departs from (`depart_to`/`depart_back` are unused) |
| `seats` | trip, direction, email | Who rides in which vehicle, `to` and `back`, and who drives |
| `gear_items` | trip, id | Things from the Brno or Swiss office, carrier, at house / back home |
| `shopping_extras` | id | Coffee, drinks, snacks and other non-meal shopping, buyer, bought |
| `audit_log` | id | Manager actions (fill-ins, imports, settings) |
| `excel_sync` | id (`sheet`) | "Update my Excel": hash of the workbook written last, last attempt (rate limit), last write, last check, last error |

## Rules enforced by the API
- Only verified `@maptiler.com` accounts; managers from `MANAGER_EMAILS`.
- Attendees edit only their own rows and only while registration is open; managers can always edit anyone.
- Only a meal's chef (or a manager) gives its recipe and the dish's name (`menu`); both start blank. Ingredients are never regenerated from it: a chef's change shows on the manager overview until a manager marks it synced.
- The whole-house clean-up (slot `Clean`) is everybody's: nobody signs up for it and it is not a cleaning shift.
- Submitting while going requires at least one cooking (chef or cook) and one cleaning shift.
- Ladies-only rooms accept only people who chose the ladies room.
- **Held beds** (derived, not stored; `worker/services/beds.ts`): someone with a bed who wishes colleagues (by email) as roommates gets free beds in their room held for them until they take any bed. Nobody else can take a held bed; the wished colleague gets it picked automatically on opening the Sleeping step and may move.
- *Start over* deletes the person's answers, shifts, bed, seats, roommate wishes and their own car (passengers are freed).

## Derived data (not stored)
- **Servings per meal**: people going who have arrived by that day and have not left (`worker/services/shopping.ts`). Arriving "on my own" counts from the first day.
- **Shopping list**: ingredients scaled from `base_servings` to the servings, summed per shop + item + unit, plus extras.
- **Starting places**: the six known ones (`DEPARTURES` in `shared/startPlaces.ts`: Brno, Jeseník, Unterägeri, Zürich,
  Praha, České Budějovice) plus the departure place of every own car (people going by own car, with their place on the
  map; `withOwnCarStarts`). A car's place with a starting place's name, or within 10 km of one, is that place; others
  are added once under the driver's place text (`place:olomouc`), with the name and rounded coordinates only.
- **Pickup groups**: the free-text start place is recognised (the starting places, other names like Prague/Zurich, city
  districts like "Brno-Líšeň") or placed with MapTiler geocoding in the browser. Everyone joins the nearest starting
  place; only text that cannot be placed on the map is grouped by name. Attendees see only counts per group;
  managers see the people on the Transport page.
- **Kitchen**: shift grid per meal and the list of people still missing a cook or clean shift (`worker/services/kitchen.ts`).

## Next year
The template (`seed/trip-template.json`) holds what repeats: rooms, meals and ingredients, shift needs, vans, gear and
places. People's home places and diets are personal data, so they stay in the database, not the template. A "copy from
last year" pre-fill can read the previous trip's `participants` rows when the 2028 trip is created.
