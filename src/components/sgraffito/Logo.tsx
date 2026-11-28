// The MapTiler mark as sgraffito: the logo's shape (a rounded diamond with a pointed foot, cut into facets by a
// 45° lattice) redrawn from its geometry as outlines, never in the logo's own colours. Facets are scratched with
// hatching or left as lime, like a carved house sign. Used left of the main door on the house facade.
import { useId } from 'react';
import { Hollow } from './Baroque';
import { leaf, polar, range, volute } from './geometry';

// Lattice nodes of the mark (box 0–51.4 × 0–54.2), named row by row from the top.
const A = '15.7 4.9', B = '35.65 4.9', C = '5.7 14.8', D = '25.67 14.75', E = '45.65 14.75', F = '15.67 24.6';
const G = '35.67 24.6', H = '5.7 34.4', I = '25.67 34.45', J = '45.65 34.4', K = '15.7 44.25', L = '35.65 44.25', M = '25.67 54.1';
const R = 14; // radius of the three rounded corners

const OUTLINE = `M${A}A${R} ${R} 0 0 1 ${B}L${E}A${R} ${R} 0 0 1 ${J}L${M}L${H}A${R} ${R} 0 0 1 ${C}Z`;
/** Outer facets: the rounded top, left and right corners and the pointed foot. */
const OUTER_FACETS = [
  `M${A}A${R} ${R} 0 0 1 ${B}L${D}Z`,
  `M${E}A${R} ${R} 0 0 1 ${J}L${G}Z`,
  `M${H}A${R} ${R} 0 0 1 ${C}L${F}Z`,
  `M${K}L${I}L${L}L${M}Z`,
];
const CENTRE = `M${D}L${G}L${I}L${F}Z`;
const LATTICE = `M${A}L${J}M${C}L${L}M${B}L${H}M${E}L${K}`;

/** The mark alone, centred on 0,0 and about 51 × 54 units. `hatch` is the id of a line pattern for the facets. */
export function MapTilerMarkGlyph({ hatch }: { hatch?: string }) {
  return (
    <g transform="translate(-25.67 -28)">
      <path d={OUTLINE} className="sg-o-lime" strokeWidth={1.3} />
      {hatch && OUTER_FACETS.map((d) => <path key={d} d={d} fill={`url(#${hatch})`} stroke="none" />)}
      <path d={CENTRE} className="sg-o-wall" stroke="none" />
      <path d="M25.67 21.2L27 24.6L25.67 28L24.34 24.6Z M22.3 24.6H29" strokeWidth={0.6} />
      <path d={LATTICE} strokeWidth={0.9} />
      <path d={OUTLINE} strokeWidth={1.3} />
    </g>
  );
}

const SCROLL_UP = volute([58, -50], [100, -62], [96, -20], 15, -90, 1);
const SCROLL_DOWN = volute([58, 50], [100, 62], [96, 20], 15, 90, -1);

/** A round sgraffito medallion with the mark, a dotted rim and scrolls with leaves at both sides; radius about 80. */
export function MapTilerMedallion() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const side = (
    <g>
      <Hollow d={SCROLL_UP} w={4.2} />
      <Hollow d={SCROLL_DOWN} w={4.2} />
      {[[78, -50, -35], [78, 50, 35], [103, -9, -12], [103, 9, 12]].map(([x, y, a]) => (
        <path key={`${x}${y}`} d={leaf(22)} transform={`translate(${x} ${y}) rotate(${a})`} className="sg-o-lime" strokeWidth={1.3} />
      ))}
      <circle cx={96} cy={-20} r={2.4} fill="currentColor" stroke="none" />
      <circle cx={96} cy={20} r={2.4} fill="currentColor" stroke="none" />
    </g>
  );
  return (
    <g>
      <defs>
        <pattern id={`${id}-hatch`} width={2.2} height={2.2} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V2.2" strokeWidth={0.55} />
        </pattern>
      </defs>
      {side}
      <g transform="scale(-1 1)">{side}</g>
      {/* Finial of three leaves on top, a drop underneath. */}
      {[-30, 0, 30].map((a) => <path key={a} d={leaf(26)} transform={`translate(0 -80) rotate(${a - 90})`} className="sg-o-lime" strokeWidth={1.3} />)}
      <path d="M0 80C8 92 6 102 0 108C-6 102 -8 92 0 80Z" className="sg-o-lime" strokeWidth={1.3} />
      <circle r={80} className="sg-o-lime" strokeWidth={2.4} />
      <circle r={74} strokeWidth={1.1} />
      {range(48).map((i) => { const [x, y] = polar(77, i * 7.5); return <circle key={i} cx={x} cy={y} r={1.25} fill="currentColor" stroke="none" />; })}
      <circle r={67} strokeWidth={1.8} />
      <circle r={63} strokeWidth={0.8} />
      <g transform="translate(0 2) scale(2.05)"><MapTilerMarkGlyph hatch={`${id}-hatch`} /></g>
    </g>
  );
}
