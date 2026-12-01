# Design: Engadin sgraffito

The trip stays in **Chasa Plan Grond** (Pradella, Scuol), a Lower Engadine house with a sgraffito facade. Sgraffito
is a lime-plaster technique: a light lime top coat is scratched through to the grey ground coat, which leaves pale
ornaments drawn in grey lines. The app borrows the motifs of that facade, plus a few accents from Swiss folk art
(Scherenschnitt paper cuts, the Alpaufzug procession of Appenzell painting, edelweiss). A second set comes from
the baroque and painted facades of the Lower Engadine: scrolled window surrounds with red shutters, floral frames
round inscription panels, a little bird over a window, and the SATOR square knotted into a gable in terracotta and
blue-green.

MapTiler tokens still give the type (Ubuntu, Open Sans), radii and spacing.

## Palette

Five colour families only: **white, very light grey, dark grey, blue and purple**. No pure black anywhere: text that Bootstrap
would set in black (table cells, emphasised text, dark text on light badges and buttons) uses the dark grey
`$sg-graphite` (`$body-emphasis-color`, `$color-contrast-dark`, `$table-color`). Raw values live once, as `$p-*` in
`src/theme/_engadin-tokens.scss`; everything else refers to role tokens (`$sg-*`). Text contrast is checked against WCAG AA
(4.5:1 for normal text).

| Family | Value | Used for | Contrast |
|---|---|---|---|
| White | `#ffffff` | cards, ornament fill, text on solid buttons | |
| Very light grey | `#f4f5f8` (+ `#e1e4eb` borders) | page background, borders, login facade wall | |
| Dark grey | `#2a2d36` | headings, strong text, the night sky on the login page | 13.8:1 on white |
| Grey | `#5a5f6e` text, `#4b4f5c` ornament lines | body text, scratched sgraffito lines | 6.4:1 / 8.2:1 |
| Blue | `#2e5be0` (dark `#1f43b0`, light `#dce5fc`) | buttons, selected toggles, checkboxes, switches, focus, map route, window light | white on blue 5.7:1 |
| Purple | `#6a43c2` (dark `#4b2d92`, soft `#8b6ad8`, light `#ece6f9`) | "where you are" accents: links, active nav, current step, progress, success, shutters and door frame | 6.6:1 on white |
| Purple-red | `#7e2e78`, `#5e1f59` | warnings (missing shifts) and destructive actions (Start over, errors) | 8.2:1 / 11:1 |

## Controls

`main.scss` maps the Bootstrap theme colours to role tokens, so every react-bootstrap variant follows the palette.

| Bootstrap colour | Token | Looks like |
|---|---|---|
| `primary` | `$sg-ink-dark` (blue) | solid buttons, selected toggles, checked boxes and switches, focus ring |
| `secondary` | `$sg-ink` (grey) | Back, Sign out, neutral badges |
| `success` | `$sg-sage` (purple) | Submit, "registration open", finished steps |
| `warning` | `$sg-attention` (purple-red) | missing-shift badges, warnings |
| `danger` | `$sg-danger` (dark purple-red) | Start over, destructive actions, errors |
| links, active nav, current step, progress | `$sg-larch` (purple) | "where you are" accents |

Solid buttons and selected toggles carry a faint incised white line inside the edge; outline buttons sit on white.

Hovering an outline button (any `outline-*` variant, including the questionnaire's answer toggles) keeps its white
look, text and border and only adds a 1px incised line in the button's own colour, 4px inside the edge, the same line
solid buttons carry in white. A hovered button never fills, so it can't be mistaken for the selected one in a toggle
group. Pressed, selected (`.active`, `aria-pressed`, checked), open dropdowns and disabled buttons get no line, and the
keyboard focus ring (a box-shadow) shows alongside it. The rule is in `src/theme/_sgraffito.scss`.

### Button sizes (from maptiler.com)

Measured with computed styles on www.maptiler.com on 28 Nov 2026: the hero's "Create free account" (`btn-primary`)
and "Documentation" (`btn-lighter`) share one size; the header's "Create account" and "Log in" are `btn-sm`. The site
has no large button, so ours is scaled from the default.

| | maptiler.com | App: default | App: `sm` | App: `lg` |
|---|---|---|---|---|
| Height | 40px (`sm` 33px) | 40px | 33px | 48px |
| Padding (y × x) | 12.5 × 18px, no border (`sm` 9 × 14px) | 11.5 × 17px + 1px border | 8 × 13px + 1px border | 14 × 23px + 1px border |
| Font | Ubuntu 13px / 500 (`sm` 12px), line height 15px | same | 12px | 15px, line height 18px |
| Letter spacing, case | normal, upper case | same | same | same |
| Radius | 4px | 4px | 4px | 4px |
| Border | 0 | 1px (outline variants need it; padding is 1px less, so the outer size is the same) | | |
| Icon gap | no icon buttons on the page (the "Read documentation" link has a 24px arrow) | 8px before an icon or spinner | | |

Colours stay the Engadin palette and the Bootstrap variants (`primary`, `outline-primary`, `success`, …). Text-like
buttons keep sentence case: `btn-link`, select-like `light` dropdowns, and the questionnaire's answer toggles
(`.choice-group`, a step smaller: 36px, 14px). Text boxes and selects are as tall as the buttons (40px, `sm` 33px).

## Layout

Desktop only. Spacing rhythm 4, 8, 12, 16, 24, 32, 48px.

| Element | Size |
|---|---|
| Page | content column 1240px, 32px padding; footer 48px below the content |
| Header | 12px above, nav links Ubuntu 15px / 500 with 12px padding, wave band underneath |
| Page title (`h1.h3`) | Ubuntu 28px / 500, dentil moulding, 24px to the content |
| Card and section titles (`h2.h5`) | 18px / 500; questionnaire step titles (`h2.h4`) 22px |
| Cards | 12px radius, 24px side padding, 20px top and bottom; headers 14px × 24px |
| Tables | rows 10px × 12px (`sm` 6px × 8px); manager tables: 15px text, 13px grey headers |
| Manager menu | a 232px lime panel (12px radius) that stays in view while the page scrolls; active item on light purple with the hexafoil |

## Tokens

Role tokens keep their facade names so the ornaments recolour without code changes; they are also exposed as CSS
variables (`--sg-*`).

| Token | Role | Colour |
|---|---|---|
| `$sg-lime` | lime wash: cards, ornament fill | white |
| `$sg-plaster` | page background (with a fine cool grain) | very light grey |
| `$sg-wall` | facade wall on the login page | light grey |
| `$sg-ink`, `$sg-line` | scratched lines, incised hairlines | grey |
| `$sg-graphite`, `$sg-slate` | headings, body text | dark grey, grey |
| `$sg-larch`, `$sg-larch-dark` | accents; shutters, door frame, roof boards, rafter ends | purple |
| `$sg-lamp` | window and door glow at night | light blue |
| `$sg-night`, `$sg-night-top`, `$sg-snow` | the winter night on the login page | dark grey, white |
| `$sg-alp-red` | small accents | purple |
| `$sg-shutter`, `$sg-teal` | baroque shutters, vines of the SATOR knot | blue |
| `$sg-ochre`, `$sg-terracotta` | volute centres, tulips, the knot | light blue, soft purple |
| `$sg-glass` | window panes by day | pale blue |
| `$sg-ink-dark`, `$sg-sage`, `$sg-attention`, `$sg-danger`, `$sg-border` | controls (see above) | |

Map colours (`TripMap.tsx`, `MyTrip.tsx`) are literal because MapLibre paint needs values; keep them equal to `$p-blue`
and `$p-purple`.

## Motifs and where they are used

| Motif (on the facade) | Component / class | In the app |
|---|---|---|
| Sun wheel at the gable top (login page) | `SunRosette` | brand mark in the header, the current questionnaire step |
| Six-petal rosette (hexafoil) beside the door | `Hexafoil`, `$sg-hexafoil` | questionnaire steps (filled when done), active manager nav item |
| Whirl rosette beside the door | `WhirlRosette`, `$sg-whirl` | loading spinner (`SgSpinner`), stat card watermark |
| Running wave band under the eaves | `.sg-band`, `$sg-wave` | header bottom edge, questionnaire progress bar (`.sg-progress`) |
| Dentil cornice over windows and door | `$sg-dentil`, `.sg-cornice` | under page titles, on top of plaques |
| Inscription tablet ("CHASA PLAN GROND") | `Plaque` | house card on *My trip*, the "Allegra!" greeting on the login page |
| Carved date ("A◎D◈1✺9✦7◎9", four signs in turn) | `DateLine` | trip year on *My trip*, "SCUOL" on the login page |
| Painted corner stones (quoins) | `$sg-quoins` | login facade wall |
| Window with larch shutters | `EngadinWindow` | login facade |
| Arched door | `.sg-door` | the sign-in card is the lit front door |
| Window with shutters that open on hover once it leads to My trip, and a lettered sign | `GroundWindow`, `ShutteredWindowArt`, `.sg-window-plate` | crossroads: the way into My trip after registering |
| Scherenschnitt Alpaufzug: herdsmen with belled cows, Alpine ibexes (the emblem of Graubünden) | `AlpFrieze` | footer on every signed-in page |
| Edelweiss | `Edelweiss` | empty states |
| Baroque scroll surround, red shutters, bird on the crest | `BaroqueWindow` | house card on *My trip* |
| Scrolled frame corners | `ScrollCorners` + `.sg-scrolled` | house card on *My trip* |
| Floral vine border of an inscription panel | `.sg-vine-frame`, `.sg-vine` | "Registered" panel, footer band |
| Vase of tulips on an inscription panel | `FlowerVase` (`polychrome`) | "Registered" panel in the questionnaire |
| Bird beside a window | `Bird` | login facade wall, "Registered" panel |
| SATOR square in an interlace with vines | `SatorKnot` | seal on the questionnaire's Review step |
| Fluted pilasters with capitals | `.sg-door::before/::after` | either side of the login door |
| The whole house front at night (slide 1 of the presentation) | `HouseArt`, `MainDoorArt`, `SideDoorArt` | crossroads (and the unused outro) |
| Winter night round the house: snowy range, forest, terraced meadows, moon, stars, snowy firs, snowman, roof snow, falling snow | `WinterSky`, `WinterGround`, `RoofSnow` (`Winter.tsx`), `.sg-scene::after` | crossroads (and the unused outro) |
| The MapTiler mark as sgraffito: outline, lattice, hatched facets, empty centre | `MapTilerMarkGlyph`, `MapTilerSgraffito` (`Logo.tsx`) | middle of the gable on the house |

Baroque ornaments (`src/components/sgraffito/Baroque.tsx`) are outlined with a dark stroke and a lime core, the
double line typical of scratched scrollwork. Volutes, leaves and Bézier points come from `geometry.ts`.

The login page assembles the whole facade at night: `FacadeGable` (roof, rafter ends, wave bands, sun wheel) on a
quoined wall with two lit windows, the greeting plaque, the date line, a dentil cornice and the door.

## Scenes

The crossroads (and the outro, built but not used) draws the house of slide 1 of the presentation at night
(`House.tsx`: `HouseArt`, `MainDoorArt`, `SideDoorArt`, positions in `HOUSE`). The art is an SVG 1000 units wide; plaque text and doors are HTML laid over it, sized
with container query units so the scene scales with its column. The drawing is 1.17 times as tall as it is wide. On
the crossroads the house fits the window under the app header (`--sg-crossroads-offset`, 128px), between 440 and
760px wide, so both doors show without scrolling on 1280 × 720 and larger.
Set `--sg-house-max` on the scene for another size. Labels come in as props, so the scenes need no i18n of their own.

The facade: three shuttered windows of one size (two upstairs, one in the middle of the wall left of the main door),
the plaque between the upper windows, a lettered sign over each door saying who it is for (`mainSign`, `sideSign`), and the MapTiler mark scratched into the middle of the gable on the centre line under the apex, in
place of the sun wheel (`GableGlyph emblem`, `MapTilerSgraffito`): the logo's shape redrawn from its lattice as
outlines with the outer facets hatched, never in the logo's own colours. Both doors sit in stone surrounds
(voussoirs, keystone, jamb blocks), without pediments or cornices:

Round the house (`Winter.tsx`), after the valley behind the real house and slide 1: a range of snowy peaks above and
behind the roof, a dark forested slope, snow-covered terraced meadows down to the house, a crescent moon,
twinkling stars and a falling star once every 30 seconds; in front, a plain snowy foreground, fir trees with snow on their tiers and a snowman; snow lying
along the roof; and snow falling over the whole scene (`.sg-scene::after`, four layers of flakes that loop, clicks
pass through). The drawing reaches above the house (`HOUSE.top`) for the sky and mountains. The scenery beside the
house shows when the scene is wider than the house (for example a 760px house in the 1176px content column).

**The ground-floor window** (`GroundWindow`, `ShutteredWindowArt`), left of the main door on the centre line of the
upper-left window, has its shutters closed.
`windowLabel` shows the window's sign (the side door's tablet and capitals, level with it and as tall, a little
shorter) over a **shut, inert** window: no hover swing, no click, no pointer cursor. Add `onWindow` (once the person has
registered) and the window becomes a real `<button>` named by `windowLabel`, covering **only the window itself**: its
frame with the shutters and the sill (`HOUSE.windowHit`); the sign, the cornice and the wall round it are never
interactive (`pointer-events: none`). The shutters stay closed at rest, swing open on hover or keyboard focus of that
area onto the lit panes with a glow (the sign turns blue), and close again when the pointer leaves. Click, Enter or
Space calls `onWindow`. Without `windowLabel`: a closed window, no sign. With reduced motion the shutters just show
open on hover and focus, without the swing.

```tsx
<CrossroadsScene … windowLabel={t('nav.myTrip')} onWindow={submitted ? () => navigate('/my-trip') : undefined} />
```

The doors carry no caption: the signs say who each door is for, `mainLabel` / `sideLabel` name the buttons (screen
readers, tooltip), and hovering or focusing a door opens it and turns its sign blue. An optional `date` is carved
over the main door like the facade's "A◎D◈1✺9✦7◎9" (`DateLine`).

- **Main door** (questionnaire / My trip): arched, a lamplit fanlight with radiating bars over a black transom, two
  larch-purple leaves with carved lozenge panels, rows of studs, curled strap hinges, a keyhole and a ring knocker.
- **Side door** (Organisers): a low segmental arch, a blue leaf with boards laid in a herringbone, a small window
  with crossed iron bars and a rosette, strap hinges, a lock plate and ring pull, and a wrought-iron lantern beside
  it. Locked (attendees): paint and iron go grey, the window and lantern are dark, and a heavy black iron bar runs
  across the whole door into the stone jambs, held by two staples, with a big padlock hanging from it.

**Crossroads** (`CrossroadsScene` in `Crossroads.tsx`), after sign-in on every visit and the screen people land on
after submitting the registration. Once registered, the plaque reads "See you in Scuol!" over "You are registered"
(`subCase="sentence"`) and the ground-floor window opens into My trip (`windowLabel`, `onWindow`, see above).

The plaque's second line (`sub`) is set as spaced small capitals by default ("SCUOL 2027"); `subCase="sentence"` sets
it as ordinary text, a little larger ("You are registered"). The two small signs (side door, window) share one
lettering and height (the window's tablet is a little shorter); the main door's sign uses the same capitals a size
larger. The side door with its surround, sign and lantern stands a little right of the main door's pilaster.

```tsx
<CrossroadsScene title="Allegra!" sub="Scuol 2027" mainSign="Registration" sideSign="Organisers" date="AD1979"
  mainLabel="Questionnaire" sideLabel="Event manager"
  sideLocked={!me.isManager} sideLockedHint="Only for the organisers" onMain={…} onSide={…} />
```

- The arched **main door** leads to the registration (questionnaire); the planked **side door** to the manager
  pages; once registered, the **ground-floor window** to My trip. Which page each one opens is the app's choice
  (`src/lib/doors.ts`). Both are real `<button>`s named by `mainLabel` / `sideLabel`. The signs over the doors say who each
  door is for; the side door's sign turns grey while it is locked.
- Hover and keyboard focus: the leaves swing open onto the lit hall, the door glows and its sign turns blue; focus
  also draws a light-blue ring round the door. Only the **door leaves** take the pointer (`.sg-door-hit`): the main
  door's two leaves below the transom, the side door's leaf below the shoulders of its arch. The fanlight, the arch,
  the stone surround and the signs are not interactive. The buttons keep their full box for focus and their names.
- `sideLocked`: grey paint and iron, a heavy iron bar and big padlock across the door, unlit window and lantern, grey sign, `aria-disabled`, `cursor: not-allowed`,
  nothing moves and clicks do nothing. `sideLockedHint` is the tooltip and is read by screen readers. The door is only
  a picture: the server decides access.

**After submitting** (`SubmitTransition` in `SubmitTransition.tsx`): a gentle fade, not a scene. The page fades into
the winter night (the crossroads' own sky, so nothing flashes) and the night lifts onto the crossroads. About 2 s in
all. With `mark` the MapTiler mark shows for a moment in the middle (off by default, as the owner prefers).

```tsx
{fading && <SubmitTransition label={t('…saved')} onMidpoint={() => navigate('/')} onDone={() => setFading(false)} />}
// one fade only: the page fades into the night, then the house is there
{fading && <SubmitTransition phases="out" duration={1500} onMidpoint={() => navigate('/')} onDone={() => setFading(false)} />}
```

| Prop | |
|---|---|
| `onMidpoint?: () => void` | once, when the night is fully in (navigate to the crossroads here); straight away when skipped |
| `onDone: () => void` | once, when the overlay has faded away (unmount it here) |
| `duration?: number` | total ms, default 2000 (1500–2500 feels calm) |
| `mark?: boolean` | show the MapTiler mark in the middle, default false |
| `label?: string` | announced to screen readers |
| `phases?: 'both' \| 'out'` | `'both'` (default): into the night and out again onto the new page. `'out'`: one fade only. The page fades into the night over 80% of `duration`, `onMidpoint` fires when it is fully dark, and after a short dark hold (the rest of `duration`) the overlay is removed in one step, with no second fade; the house's sky is the same night, so it is simply there. Try `duration={1500}` |

The midpoint and the end follow the fade animation itself, so the page changes only behind the full night and the
overlay goes only once it is invisible. A click or Escape skips to the end. With reduced motion: no mark, the night
is there at once (midpoint immediately) and fades away in 0.45 s. With `phases="out"` and reduced motion it is an instant switch: midpoint and end straight away, no overlay shown.

**Outro** (`OutroScene` in `Outro.tsx`): **built but not used.** It was meant to play after submitting; the owner
prefers landing straight on the crossroads, so the app no longer shows it. The component stays for later:

```tsx
<OutroScene title="See you in Scuol!" sub="Registered" mainSign="Registration" sideSign="Organisers"
  duration={3600} onDone={() => navigate('/my-trip')} />
```

A fixed overlay over the page: the night fades in (0.6s), the house rises into place, the plaque text appears
(1.2s), the windows light up one after the other (1.1s, 1.4s), then the main door (1.8s); the last 0.5s fade out
and `onDone` runs once. A click, Escape, Enter or Space skips to `onDone`. With `prefers-reduced-motion` nothing moves:
the lit house is shown still for at most 1.8s.

## Vehicles

`src/pages/manager/VehicleArt.tsx`: top views, front at the top, fixed pixel sizes, seats laid over them as HTML. Drawn
as cutaways like a seating plan (body shell, windscreen, mirrors, lights, door seams, the cabin floor open), after the
real cars' top-view proportions: Mercedes Vito about 5.1 × 1.93 m, Škoda Octavia 4.7 × 1.83 m. Lengths are a little
shorter than to scale because the seat grid is denser than real seats. No tyres: they are hidden under the body
from above.

| Kind | Seats | Drawing | Size (2 + 3 + 3 / 2 + 3 / 2 + 2) |
|---|---|---|---|
| `van` | 2 + 3 + 3 | `VanBody`: Vito Tourer. Short sloping bonnet, swept headlights, grille, big windscreen with wipers, small swept-back mirrors, a partition right behind the front seats (on the door-seam line), sliding-door rail on the right, glazed tailgate, corner tail lights | 170 × 346 px |
| `cargo` | 2 + 3 | `CargoBody`: Vito crew-cab panel van, as long as the passenger van. The same cab and partition, a bulkhead behind the second row, a cargo floor with tie-down rails and rings, split rear doors with hinges (`cargoHeight`, `cargoArea`) | 170 × 346 px |
| `car` | 2 + 2 | `CarBody`: Octavia liftback. Long creased bonnet, slim headlights, small mirrors, raked windscreen, rear window and a short boot lid with a spoiler lip, wrap-round tail lights (`carHeight`) | 140 × 277 px |

Every Vito on the plan has the same length. `seatRows(kind, seats)` takes all three kinds. `vehicleLayout(kind, seats, vanRows)` returns the rows, the outer size and
the cabin box, and `VehicleBody` picks the drawing; the parking lot can use those two instead of branching on the kind.
In a 3-seat car the back passenger sits behind the driver (car rows start on the left). An occupied seat stands out (light blue with a blue rim and backrest, the name bold in dark blue); empty seats stay
quiet grey; a picked person is solid blue with white text. A long vehicle name in the bay header (`.lot-bay-head`) wraps onto a second line instead of being cut off. A cargo
van uses the van's markup with the class `vehicle-cargo` instead of `vehicle-van`; its `.vehicle-luggage`
box (labelled "Cargo") stretches over the cargo area. The seats' cabin box always ends 18px before the back.

## Grouping

Classes in `src/theme/_groups.scss` for a block that asks one main question or shows one status (the variants the
owner chose in round 2).

- **Main question on its own line** (questionnaire, "Are you coming?"): `.q-lead` on the `Form.Group` holds the
  label and a `.q-lead-hint` on the left and a larger toggle (`.choice-group.choice-group-lg`) on the right, on a
  tinted panel above the questions that depend on it.
- **Status, then dates, then actions** (Overview, registration): `.status-card` with `.status-head` (title,
  `.status-pill` with `is-open`, `is-scheduled` or `is-closed`, `.status-note`), `.status-dates`
  (`dl > div > dt + dd`) and a `.status-timeline` bar showing where today sits between the dates (`--pos`), then
  `.status-actions` as a tinted footer (label, the three mode buttons, a note on what the current mode does).

### Editable timeline (registration dates as a slider)

Add `is-editable` to `.status-timeline` to make it a slider: two handles set "opens" and "closes", the purple range
between them is the registration window, and today's marker stays put. The bar spans whatever window of dates the
page chooses (for example a few weeks round the window); the page converts dates to percentages of the bar and
back, and owns dragging, keyboard steps and saving. The theme only draws.

```tsx
<div className={`status-timeline is-editable${dragging ? ' is-dragging' : ''}`}
  style={{ '--from': `${opensPct}%`, '--to': `${closesPct}%`, '--pos': `${todayPct}%` } as CSSProperties}>
  <span className="status-timeline-range" />
  <span className="status-timeline-today"><span className="status-timeline-today-label">{t('m.today')}</span></span>
  <button type="button" role="slider" data-edge="opens" className={`status-handle${dragging === 'opens' ? ' is-dragging' : ''}`}
    aria-label={t('m.opens')} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={fmt(opens)}
    onPointerDown={…} onPointerMove={…} onPointerUp={…} onKeyDown={…}>
    <span className="status-handle-label">{fmtShort(opens)}</span>
  </button>
  <button type="button" role="slider" data-edge="closes" className="status-handle" …>
    <span className="status-handle-label">{fmtShort(closes)}</span>
  </button>
</div>
```

| Class / attribute | Role |
|---|---|
| `--from`, `--to`, `--pos` on `.status-timeline` | opens, closes and today, in % of the bar |
| `.status-timeline-range` | the purple window between the handles |
| `.status-timeline-today` (+ `-label`) | a fixed tick with "Today" above it |
| `button.status-handle[role=slider][data-edge=opens\|closes]` | a 32px hit area placed at `--from` / `--to`; its knob is a solid 18px dot in the range's purple with a thin lime rim; grab cursor |
| `.status-handle-label` | the date under the handle, in the grey of the "Opens"/"Closes" titles |
| `.is-dragging` on the handle (and the timeline) | knob enlarged in dark purple, grabbing cursor, label purple and bold |
| `:hover`, `:focus-visible`, `:disabled` / `aria-disabled` | knob grows; purple focus ring; grey and still |

Keyboard (in the page): arrow keys move a handle by one step (an hour or a day), Page Up/Down by a larger step,
Home/End to the bar's ends; keep `aria-valuenow` and `aria-valuetext` current. Without `is-editable` the timeline
stays the read-only bar (fill from opens to today, `--pos` only).

### Buttons on hover

Outline buttons get their lime background through Bootstrap's `--bs-btn-bg`, never a plain `background`, so hover,
focus, active and `aria-pressed="true"` keep their filled colours and the label stays readable. Do the same for any
new button background.

### Quiet inline actions (`.bed-free`)

On Accommodation, while a manager is placing someone, each free bed offers a small "free" button. Give it
`className="bed-free"` (on `<Button variant="link">` or a plain `<button>`, instead of `link-primary`): slate grey and
not underlined at rest, like the bed text around it; on hover or keyboard focus it turns primary blue (`$sg-ink-dark`)
with an underline, and keyboard focus also gets a 2px blue ring. The class resets padding, border and font, so drop
`p-0` / `small` if they fight it; keep `ms-2` for the gap.

## Rules

- Ornaments are SVG. Strokes use `currentColor`; lime, wall, larch and lamp fills use the `.sg-o-*` classes. No hex
  values in components.
- Repeating bands are CSS masks (`sg-mask` mixin) painted with a token colour, so they recolour by changing
  `background`.
- Ornaments are decorative: `aria-hidden` unless given a `title`. `DateLine` exposes its text as an accessible label.
- Motion is limited to the spinner, the step hover turn, the progress fill, the crossroads doors and window, the falling
  snow, twinkling stars and falling star of the crossroads, the submit transition, and the (unused) outro; all of it stops under
  `prefers-reduced-motion`.
- Use ornaments sparingly: one hero motif per screen, bands as edges, rosettes as markers.
- Add `sg-plain` to a page `h1` that should not get the dentil underline (for example when a band follows).
