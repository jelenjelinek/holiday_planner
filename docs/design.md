# Design: Engadin sgraffito

The trip stays in **Chasa Plan Grond** (Pradella, Scuol), a Lower Engadine house with a sgraffito facade. Sgraffito
is a lime-plaster technique: a light lime top coat is scratched through to the grey ground coat, which leaves pale
ornaments drawn in grey lines. The app borrows the motifs of that facade, plus a few accents from Swiss folk art
(Scherenschnitt paper cuts, the Alpaufzug procession of Appenzell painting, edelweiss). A second set comes from
the baroque and painted facades of the Lower Engadine: scrolled window surrounds with red shutters, floral frames
round inscription panels, a little bird over a window, and the SATOR square knotted into a gable in terracotta and
blue-green.

MapTiler stays the brand: buttons, links, focus and state colours keep using `src/theme/_maptiler-tokens.scss`.
The sgraffito layer dresses surfaces and adds ornaments; it never replaces an interactive colour.

## Tokens

`src/theme/_engadin-tokens.scss`, also exposed as CSS variables (`--sg-*`).

| Token | Use |
|---|---|
| `$sg-lime` | lime wash: cards, ornament fill |
| `$sg-plaster` | page background (with a fine plaster grain) |
| `$sg-wall` | facade wall on the login page |
| `$sg-ink` | the scratched grey line: all ornament strokes |
| `$sg-line` | incised hairlines inside cards |
| `$sg-larch`, `$sg-larch-dark` | shutters, door, roof boards, rafter ends |
| `$sg-lamp` | lamplight in windows, the door glow |
| `$sg-night`, `$sg-night-top`, `$sg-snow` | the winter night on the login page |
| `$sg-alp-red` | Swiss red, reserved for small accents |
| `$sg-shutter` | oxblood shutters of the baroque window |
| `$sg-ochre`, `$sg-terracotta`, `$sg-teal` | painted (polychrome) accents: volute centres, tulips, the SATOR knot and its vines |
| `$sg-glass` | window panes by day |

## Motifs and where they are used

| Motif (on the facade) | Component / class | In the app |
|---|---|---|
| Sun wheel at the gable top | `SunRosette` | brand mark in the header, the current questionnaire step |
| Six-petal rosette (hexafoil) beside the door | `Hexafoil`, `$sg-hexafoil` | questionnaire steps (filled when done), active manager nav item |
| Whirl rosette beside the door | `WhirlRosette`, `$sg-whirl` | loading spinner (`SgSpinner`), stat card watermark |
| Running wave band under the eaves | `.sg-band`, `$sg-wave` | header bottom edge, questionnaire progress bar (`.sg-progress`) |
| Dentil cornice over windows and door | `$sg-dentil`, `.sg-cornice` | under page titles, on top of plaques |
| Inscription tablet ("CHASA PLAN GROND") | `Plaque` | house card on *My trip*, the "Allegra!" greeting on the login page |
| Carved date ("A◇D◇1◇6◇…") | `DateLine` | trip year on *My trip*, "SCUOL" on the login page |
| Painted corner stones (quoins) | `$sg-quoins` | login facade wall |
| Window with larch shutters | `EngadinWindow` | login facade |
| Arched door | `.sg-door` | the sign-in card is the lit front door |
| Scherenschnitt Alpaufzug | `AlpFrieze` | footer on every signed-in page |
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
