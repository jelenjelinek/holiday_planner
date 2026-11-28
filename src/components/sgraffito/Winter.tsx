// Winter scenery round the house, after the valley behind the real Chasa Plan Grond (Pradella, Lower Engadine) and
// slide 1 of the presentation: a range of snowy peaks above and behind the roof, a falling star now and then, a dark forested slope below them,
// snow-covered terraced meadows down to the house, a crescent moon and a few twinkling stars; in front, fir trees
// with snow on their tiers, a snowman, and snow lying on the roof. Drawn in the house's own coordinates (HOUSE in
// House.tsx) but mostly outside the facade, so it shows wherever the scene is wider than the house and is clipped by
// the scene elsewhere. Colours come from .sg-o-* / .sg-s-* classes; the twinkle and the falling snow (_scenes.scss)
// stop under prefers-reduced-motion.
import { useId } from 'react';
import { range } from './geometry';

const GROUND = 860;
type Pt = [number, number];

/** The skyline of the range, west to east; the big summits sit left and right, as seen from Pradella. */
const RIDGE: Pt[] = [
  [-1400, 160], [-1180, -20], [-1060, 30], [-900, -130], [-790, -90], [-680, -160], [-560, -70], [-430, -10], [-300, 40],
  [-170, -40], [-40, -100], [80, -60], [200, -120], [330, -50], [440, -80], [560, -30], [680, -110], [800, -70],
  [930, -150], [1060, -110], [1200, -190], [1330, -150], [1470, -60], [1600, -120], [1760, -30], [1900, -80], [2100, 30], [2300, 140],
];
const path = (pts: Pt[]) => `M${pts.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join('L')}Z`;

/** The skyline, set a little lower so there is sky above the summits. */
const SKYLINE: Pt[] = RIDGE.map(([x, y]) => [x, y + 40]);
/** Rock of the range down to the forest. */
const RANGE = path([[-1400, 700], ...SKYLINE, [2300, 700]]);
/** Snow on the upper slopes: deeper on the high summits, thin on the saddles, ending in ragged tongues. */
const SNOW = (() => {
  const depth = (y: number) => 34 + Math.max(0, 60 - y) * 0.55;
  const lower: Pt[] = [];
  SKYLINE.forEach(([x, y], i) => {
    lower.push([x, y + depth(y)]);
    const next = SKYLINE[i + 1];
    if (next) {
      const my = (y + next[1]) / 2;
      lower.push([x + (next[0] - x) * 0.3, my + depth(my) * 0.55]);
      lower.push([x + (next[0] - x) * 0.6, my + depth(my) * 1.15]);
    }
  });
  return path([...SKYLINE, ...lower.reverse()]);
})();

/** Height of the forest's upper edge across the valley (lower near the house, higher at the sides). */
const FOREST_TOP: Pt[] = [[-1400, 250], [-900, 300], [-400, 380], [-100, 440], [500, 470], [1100, 440], [1500, 360], [1900, 290], [2300, 240]];
const at = (line: Pt[], x: number) => {
  const k = line.findIndex(([px]) => px >= x);
  if (k <= 0) return line[Math.max(k, 0)][1];
  const [x0, y0] = line[k - 1], [x1, y1] = line[k];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
};
/** The forest: its top edge is a row of little spruce tips. */
const FOREST = (() => {
  const top: Pt[] = [];
  for (let x = -1400; x <= 2300; x += 16) { top.push([x, at(FOREST_TOP, x)]); top.push([x + 8, at(FOREST_TOP, x + 8) - 20]); }
  const bottom = FOREST_TOP.map(([x, y]) => [x, y + 190] as Pt).reverse();
  return path([...top, ...bottom]);
})();
/** Snowy meadows from the forest down to the house, with the terraces of the hillside. */
const MEADOWS = path([...FOREST_TOP.map(([x, y]) => [x, y + 180] as Pt), [2300, GROUND], [-1400, GROUND]]);
const TERRACES = [60, 120, 175].map((dy) => `M${FOREST_TOP.map(([x, y]) => `${x} ${Math.min(y + 180 + dy, GROUND - 12)}`).join('L')}`).join('');

/** A four-pointed star. */
const star = (x: number, y: number, r: number) => `M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z`;
const STARS: [number, number, number][] = [
  [-1100, -180, 8], [-760, -215, 7], [-420, -150, 6], [-260, -212, 7], [60, -200, 6], [300, -226, 8], [520, -168, 6],
  [760, -214, 7], [990, -222, 6], [1400, -214, 8], [1560, -182, 6], [1850, -200, 7], [2060, -120, 6],
];

/** Sky, range, forest and meadows: behind the house and the snow. */
export function WinterSky() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <g stroke="none">
      <defs>
        {/* The falling star's tail: bright at the head, fading out behind it. */}
        <linearGradient id={`${id}-tail`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" className="sg-stop-lamp" />
          <stop offset="1" className="sg-stop-lamp" stopOpacity={0} />
        </linearGradient>
      </defs>
      {/* A falling star once every 30 seconds, high above the roof (animation in _scenes.scss). */}
      <g className="sg-falling-star">
        <g transform="rotate(-15.7)">
          <rect x={0} y={-1.8} width={130} height={3.6} rx={1.8} fill={`url(#${id}-tail)`} />
        </g>
        <circle r={3.4} className="sg-o-lamp" />
      </g>
      {STARS.map(([x, y, r], i) => <path key={i} d={star(x, y, r)} className="sg-o-lamp sg-twinkle" style={{ animationDelay: `${(i * 0.73) % 3.2}s` }} />)}
      {/* Crescent moon with a faint halo, high on the left. */}
      <circle cx={-170} cy={-168} r={64} className="sg-o-lamp sg-halo-faint" />
      <path d="M-170 -206A38 38 0 1 0 -170 -130A52 52 0 0 1 -170 -206Z" className="sg-o-lamp" />
      <path d={RANGE} className="sg-o-mountain" />
      <path d={SNOW} className="sg-o-alp-snow" />
      <path d={MEADOWS} className="sg-o-meadow" />
      <path d={TERRACES} className="sg-s-terrace" fill="none" strokeWidth={2} />
      <path d={FOREST} className="sg-o-forest" />
    </g>
  );
}

/** A fir in the paper-cut style of the frieze, snow on each tier; `x` is its centre, `s` its scale (1 = 40 × 58). */
function Fir({ x, s }: { x: number; s: number }) {
  return (
    <g transform={`translate(${x - 20 * s} ${GROUND + 10 - 58 * s}) scale(${s})`} stroke="none">
      <rect x={17.5} y={46} width={5} height={12} className="sg-o-trunk" />
      <path d="M20 0L32 18H8ZM20 10L36 32H4ZM20 22L40 48H0Z" className="sg-o-tree" />
      <path d="M8 18Q14 14 20 16.8Q26 14 32 18Q26 16.2 20 18.4Q14 16.2 8 18ZM4 32Q12 27 20 30.6Q28 27 36 32Q28 29.6 20 32.6Q12 29.6 4 32ZM0 48Q10 42 20 46.4Q30 42 40 48Q30 45.4 20 48.6Q10 45.4 0 48Z" className="sg-o-snow" />
      <path d="M16.6 5L20 0L23.4 5Q20 3.6 16.6 5Z" className="sg-o-snow" />
    </g>
  );
}

/** A snowman with a hat, coal buttons and stick arms, standing right of the house. */
function Snowman({ x }: { x: number }) {
  return (
    <g strokeWidth={1.6}>
      <path d={`M${x - 26} ${GROUND - 54}L${x - 62} ${GROUND - 82}M${x - 52} ${GROUND - 74}L${x - 60} ${GROUND - 92}M${x + 26} ${GROUND - 54}L${x + 60} ${GROUND - 76}`} className="sg-s-iron" strokeWidth={3} strokeLinecap="round" />
      <circle cx={x} cy={GROUND - 30} r={34} className="sg-o-snow" />
      <circle cx={x} cy={GROUND - 82} r={24} className="sg-o-snow" />
      <circle cx={x} cy={GROUND - 120} r={17} className="sg-o-snow" />
      <path d={`M${x - 20} ${GROUND - 133}H${x + 20}M${x - 12} ${GROUND - 133}V${GROUND - 158}H${x + 12}V${GROUND - 133}`} className="sg-o-iron" strokeWidth={3} />
      <rect x={x - 12} y={GROUND - 158} width={24} height={25} className="sg-o-iron" stroke="none" />
      <path d={`M${x} ${GROUND - 118}L${x + 18} ${GROUND - 115}L${x} ${GROUND - 113}Z`} className="sg-o-terra" stroke="none" />
      {[[-6, -124], [6, -124], [0, -90], [0, -78], [0, -40], [0, -26]].map(([dx, dy]) => (
        <circle key={`${dx}${dy}`} cx={x + dx} cy={GROUND + dy} r={2.6} className="sg-o-iron" stroke="none" />
      ))}
    </g>
  );
}

/** Trees and the snowman on the snow, either side of the house. */
export function WinterGround() {
  return (
    <g>
      <Fir x={-560} s={3.4} /><Fir x={-360} s={5.4} /><Fir x={-170} s={3.9} /><Fir x={-60} s={2.6} />
      <Fir x={1060} s={2.8} /><Fir x={1330} s={5.2} /><Fir x={1520} s={3.6} /><Fir x={1700} s={4.6} />
      <Snowman x={1180} />
    </g>
  );
}

/** Snow lying along the top of the roof: a white edge with soft lumps. */
export function RoofSnow() {
  const lumps = range(23).map((i) => {
    const t = (i + 0.5) / 23;
    const x = -24 + t * 1048, left = x <= 500;
    const y = left ? 254 - ((x + 28) * 254) / 528 : ((x - 500) * 254) / 528;
    return [x, y - 3, left ? -25.7 : 25.7] as const;
  });
  return (
    <g>
      <path d="M-30 252L500 -3L1030 252" className="sg-s-snow" strokeWidth={8} strokeLinecap="round" />
      {lumps.map(([x, y, a]) => <ellipse key={x} cx={x} cy={y} rx={14} ry={6} transform={`rotate(${a} ${x} ${y})`} className="sg-o-snow" stroke="none" />)}
    </g>
  );
}
