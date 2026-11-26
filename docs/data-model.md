# Data model

D1 (SQLite). Source of truth: `worker/db/schema.ts`. All trip data is keyed by `trip_id` (e.g. `2027`).

| Table | Key | Purpose |
|---|---|---|
| `trips` | id | Name, place, start date, days, registration window (`opens`, `closes`, manual `override` open/closed) |
| `employees` | email | Invite list from the employee .xlsx. Re-import upserts and sets `active = 0` for people no longer listed |
| `participants` | trip, email | Questionnaire answers: attendance, days, activities, ski pass, home place + coordinates, travel mode, car seats, licence, van driver, diet, allergy, drinks, ladies room, snoring, gear note, current step, `submitted_at` |
| `rooms` | trip, id | House layout from the template: building, floor, beds, extra beds, ladies only |
| `bed_assignments` | trip, room, bed | One person per bed, one bed per person (unique trip+email) |
| `roommate_wishes` | trip, email, wish | Up to 4 preferred roommates per person |
| `meals` | trip, id | Day, slot, times, dish, cooks/cleaners needed, base servings, veg/vegan option |
| `meal_ingredients` | id | Per meal: item, qty for `base_servings`, unit, shop |
| `shifts` | trip, meal, email | Role `chef` / `cook` / `clean`. A chef counts as a cook |
| `vehicles` | trip, id | Rented vans (template) and own cars (`kind = car`, `owner_email`) |
| `seats` | trip, direction, email | Who rides in which vehicle, `to` and `back`, and who drives |
| `gear_items` | trip, id | Things from the Brno or Swiss office, carrier, at house / back home |
| `shopping_extras` | id | Coffee, drinks, snacks and other non-meal shopping, buyer, bought |
| `audit_log` | id | Manager actions (fill-ins, imports, settings) |

## Rules enforced by the API
- Only verified `@maptiler.com` accounts; managers from `MANAGER_EMAILS`.
- Attendees edit only their own rows and only while registration is open; managers can always edit anyone.
- Submitting while going requires at least one cooking (chef or cook) and one cleaning shift.
- Ladies-only rooms accept only people who chose the ladies room.
- *Start over* deletes the person's answers, shifts, bed, seats, roommate wishes and their own car (passengers are freed).

## Derived data (not stored)
- **Servings per meal**: people going who have arrived by that day and have not left (`worker/services/shopping.ts`).
- **Shopping list**: ingredients scaled from `base_servings` to the servings, summed per shop + item + unit, plus extras.
- **Kitchen**: shift grid per meal and the list of people still missing a cook or clean shift (`worker/services/kitchen.ts`).

## Next year
The template (`seed/trip-template.json`) holds what repeats: rooms, meals and ingredients, shift needs, vans, gear and
places. People's home places and diets are personal data, so they stay in the database, not the template. A "copy from
last year" pre-fill can read the previous trip's `participants` rows when the 2028 trip is created.
