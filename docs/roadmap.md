# Roadmap

## Built (framework)
- Repo structure, Cloudflare Worker + D1 + Static Assets under `/holiday`, deploy pipeline
- Sign-in: Google (own OIDC), Cloudflare Access option, local dev mode; managers from a secret
- Trip created from the template (rooms, meals + ingredients, vans, gear, extras)
- API: me, trip, my answers (partial save, submit, start over), my shifts, my bed, roommate wishes;
  manager overview, participants (view, fill in), employee import, trip settings (registration window), kitchen, shopping
- UI: login, app shell with CZ/EN, questionnaire (step bar, step 1 *Attendance* complete), My trip with MapTiler map,
  manager overview with registration controls, employee .xlsx import, kitchen grid + .xlsx export, shopping list + .xlsx export
- Tests: identity rules, shopping maths, API access and validation (20 tests)

## V1 (to build next, in this order)
1. Questionnaire steps 2–6: travel (home place with MapTiler Geocoding, ride or own car, licence, van driving),
   food & kitchen (diet, allergy, drinks, shift picker with chef/cook/clean), sleeping (ladies room, snoring,
   roommate wishes, visual room plan with bed picking), gear, review + submit
2. My trip: ride there/back, room and roommates, kitchen shifts, gear, route on the map (MapTiler Routing API)
3. Manager pages: attendees table with fill-in, transport board (vans/cars, seats, drivers, pickups),
   rooms board, kitchen shift editing + auto-fill, activities summary
4. Exports: attendee list, transport plan, rooms list (kitchen shifts and shopping already export)

## V2
- Costs: budget, expenses, per-person settlement after the event
- Copy attendees' home places and diets from last year's trip as a pre-fill

## Open questions
- Which Cloudflare account/zone admin creates the routes, D1, R2 and API token?
- Google OAuth client (Internal) in MapTiler's GCP org, or Cloudflare Access with enough seats?
- Is the MapTiler Routing API enabled on the company plan?
- Is there an internal MapTiler design-system package or Figma library to replace `src/theme/_maptiler-tokens.scss`?
- Deadline for opening registration.
