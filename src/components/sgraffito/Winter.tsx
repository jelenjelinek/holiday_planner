// Winter scenery round the house, after slide 1 of the presentation: snowy peaks behind it, a crescent moon and a
// few twinkling stars, fir trees with snow on their tiers, a snowman, and snow lying on the roof. Drawn in the house's
// own 1000 × 1000 coordinates but mostly outside 0–1000, so it shows wherever the scene is wider than the house and
// is clipped by the scene elsewhere. Colours come from .sg-o-* classes; the twinkle and the falling snow
// (_scenes.scss) stop under prefers-reduced-motion.
import { range } from './geometry';

const GROUND = 860;

/** Peaks of the far range (x, y); the house hides the part between 0 and 1000. */
const PEAKS: [number, number][] = [
  [-1350, 560], [-950, 430], [-560, 470], [-200, 520], [1180, 520], [1560, 450], [1950, 480], [2350, 540],
];
const VALLEYS: [number, number][] = [
  [-1200, 650], [-760, 600], [-380, 640], [-60, 700], [1060, 700], [1380, 640], [1760, 610], [2150, 640],
];

function ridge() {
  const pts: [number, number][] = [[-1700, GROUND]];
  const all = [...PEAKS.slice(0, 4).flatMap((p, i) => [p, VALLEYS[i]]), [500, 760] as [number, number], ...PEAKS.slice(4).flatMap((p, i) => [VALLEYS[i + 4], p])];
  pts.push(...all, [2700, GROUND]);
  return `M${pts.map(([x, y]) => `${x} ${y}`).join('L')}Z`;
}

/** A jagged snow cap on a peak. */
const cap = ([x, y]: [number, number]) => `M${x - 62} ${y + 64}L${x} ${y}L${x + 60} ${y + 62}L${x + 34} ${y + 50}L${x + 16} ${y + 64}L${x - 6} ${y + 46}L${x - 30} ${y + 60}Z`;

/** A four-pointed star. */
const star = (x: number, y: number, r: number) => `M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z`;
const STARS: [number, number, number][] = [
  [-700, 150, 9], [-420, 60, 7], [-240, 200, 6], [110, 70, 7], [880, 90, 6], [1120, 40, 8], [1420, 210, 6], [1640, 90, 9], [1900, 170, 6],
];

/** Sky and far range: behind the house and the snow. */
export function WinterSky() {
  return (
    <g stroke="none">
      {STARS.map(([x, y, r], i) => <path key={i} d={star(x, y, r)} className="sg-o-lamp sg-twinkle" style={{ animationDelay: `${(i * 0.73) % 3.2}s` }} />)}
      {/* Crescent moon with a faint halo, high on the left. */}
      <circle cx={-150} cy={96} r={70} className="sg-o-lamp sg-halo-faint" />
      <path d="M-150 54A42 42 0 1 0 -150 138A58 58 0 0 1 -150 54Z" className="sg-o-lamp" />
      <path d={ridge()} className="sg-o-mountain" />
      {PEAKS.map((p) => <path key={p.join()} d={cap(p)} className="sg-o-peak" />)}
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
