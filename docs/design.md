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

Five colour families only: **white, very light grey, dark grey, blue and purple**. Raw values live once, as `$p-*` in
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
| Sun wheel at the gable top | `SunRosette` | brand mark in the header, the current questionnaire step |
| Six-petal rosette (hexafoil) beside the door | `Hexafoil`, `$sg-hexafoil` | questionnaire steps (filled when done), active manager nav item |
| Whirl rosette beside the door | `WhirlRosette`, `$sg-whirl` | loading spinner (`SgSpinner`), stat card watermark |
| Running wave band under the eaves | `.sg-band`, `$sg-wave` | header bottom edge, questionnaire progress bar (`.sg-progress`) |
| Dentil cornice over windows and door | `$sg-dentil`, `.sg-cornice` | under page titles, on top of plaques |
| Inscription tablet ("CHASA PLAN GROND") | `Plaque` | house card on *My trip*, the "Allegra!" greeting on the login page |
| Carved date ("A◎D◈1✺9✦7◎9", four signs in turn) | `DateLine` | trip year on *My trip*, "SCUOL" on the login page |
| Painted corner stones (quoins) | `$sg-quoins` | login facade wall |
| Window with larch shutters | `EngadinWindow` | login facade |
| Arched door | `.sg-door` | the sign-in card is the lit front door |
| Scherenschnitt Alpaufzug: herdsmen with belled cows, Alpine ibexes (the emblem of Graubünden) | `AlpFrieze` | footer on every signed-in page |
| Edelweiss | `Edelweiss` | empty states |
| Baroque scroll surround, red shutters, bird on the crest | `BaroqueWindow` | house card on *My trip* |
| Scrolled frame corners | `ScrollCorners` + `.sg-scrolled` | house card on *My trip* |
| Floral vine border of an inscription panel | `.sg-vine-frame`, `.sg-vine` | "Registered" panel, footer band |
| Vase of tulips on an inscription panel | `FlowerVase` (`polychrome`) | "Registered" panel in the questionnaire |
| Bird beside a window | `Bird` | login facade wall, "Registered" panel |
| SATOR square in an interlace with vines | `SatorKnot` | seal on the questionnaire's Review step |
| Fluted pilasters with capitals | `.sg-door::before/::after` | either side of the login door |

Baroque ornaments (`src/components/sgraffito/Baroque.tsx`) are outlined with a dark stroke and a lime core, the
double line typical of scratched scrollwork. Volutes, leaves and Bézier points come from `geometry.ts`.

The login page assembles the whole facade at night: `FacadeGable` (roof, rafter ends, wave bands, sun wheel) on a
quoined wall with two lit windows, the greeting plaque, the date line, a dentil cornice and the door.

## Rules

- Ornaments are SVG. Strokes use `currentColor`; lime, wall, larch and lamp fills use the `.sg-o-*` classes. No hex
  values in components.
- Repeating bands are CSS masks (`sg-mask` mixin) painted with a token colour, so they recolour by changing
  `background`.
- Ornaments are decorative: `aria-hidden` unless given a `title`. `DateLine` exposes its text as an accessible label.
- Motion is limited to the spinner, the step hover turn and the progress fill, and all of it stops under
  `prefers-reduced-motion`.
- Use ornaments sparingly: one hero motif per screen, bands as edges, rosettes as markers.
- Add `sg-plain` to a page `h1` that should not get the dentil underline (for example when a band follows).
