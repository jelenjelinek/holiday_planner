// The front of an Engadine house at night, after slide 1 of the presentation and the real Chasa Plan Grond: larch
// gable with the MapTiler mark scratched into its middle, a dentil band under the eaves, quoins, three shuttered
// windows, the inscription plaque, an optional carved date, the arched main door and the smaller side door with its
// lantern, each door with a lettered sign saying who it is for. The Lower Engadine scenery round it comes from
// Winter.tsx. Used by the crossroads and outro scenes. Drawn in house units (facade 0–1000 × 0–860, sky above, snow
// below, see HOUSE); the scenes lay HTML (plaque text, signs, date, door buttons) over it at the positions in HOUSE.
// Colours come from the .sg-o-* / .sg-s-* classes, never from values here.
import { useId, type ReactNode } from 'react';
import { MapTilerSgraffito } from './Logo';
import { GableGlyph, WindowGlyph } from './Ornaments';
import { polar, range, volute } from './geometry';
import { RoofSnow, WinterGround, WinterSky } from './Winter';

/** How far the side door group (surround, lantern) is moved right of its drawn coordinates, in house units. */
const SIDE_SHIFT = 24;

/**
 * Positions in the drawing, for the HTML laid over it. The house stands in 0–1000 × 0–860; the drawing reaches up
 * to `top` for the sky and mountains behind the roof and down to `bottom` for the snow in front.
 */
export const HOUSE = {
  w: 1000, top: -240, bottom: 930, ground: 860,
  plaque: { x: 360, y: 332, w: 280, h: 84 },
  mainDoor: { x: 418, y: 564, w: 164, h: 296 },
  /** The side door, its surround, lantern and sign sit SIDE_SHIFT right of their drawn place, clear of the main door's pilaster. */
  sideDoor: { x: 717, y: 646, w: 110, h: 214 },
  /** Lettered signs over the doors (who each door is for); the text is HTML. */
  mainSign: { x: 364, y: 482, w: 272, h: 42 },
  /** The carved date over the main door, like "A◎D◈1✺9✦7◎9" on the real facade. */
  date: { x: 370, y: 434, w: 260, h: 32 },
  /**
   * The ground-floor window left of the main door (see GroundWindow), on the centre line of the upper-left window
   * (x 200): its sign at the top, level with and as big as the side door's (y 562–604), the window itself in the lower
   * 202 units (y 630–832).
   */
  groundWindow: { x: 104, y: 562, w: 192, h: 270 },
  sideSign: { x: 672, y: 562, w: 200, h: 42 },
  /** The ground-floor window's clickable area: its frame with the closed shutters and the sill (not the cornice or wall). */
  windowHit: { x: 136, y: 681, w: 128, h: 135 },
  /** The ground-floor window's sign: the side door's lettering and height, a little shorter. */
  windowSign: { w: 176, h: 42 },
};

/** CSS box (percentages of the drawing) for an element laid over the house. */
export function houseBox(r: { x: number; y: number; w: number; h: number }) {
  const h = HOUSE.bottom - HOUSE.top;
  return { left: `${(r.x / HOUSE.w) * 100}%`, top: `${((r.y - HOUSE.top) / h) * 100}%`, width: `${(r.w / HOUSE.w) * 100}%`, height: `${(r.h / h) * 100}%` };
}

/** Stone arch round the main door: voussoirs between the outer and inner arch, a keystone on top. */
function MainSurround() {
  const cx = 500, cy = 646, inner = 82, outer = 106;
  const joints = range(11).filter((i) => i !== 5).map((i) => {
    const a = (i - 5) * 16.4; // fan of joints either side of the keystone (0° = up)
    const [x1, y1] = polar(inner, a), [x2, y2] = polar(outer, a);
    return `M${cx + x1} ${cy + y1}L${cx + x2} ${cy + y2}`;
  }).join('');
  return (
    <g>
      <path fillRule="evenodd" className="sg-o-lime" strokeWidth={2}
        d={`M394 860V${cy}A${outer} ${outer} 0 0 1 606 ${cy}V860ZM418 860V${cy}A${inner} ${inner} 0 0 1 582 ${cy}V860Z`} />
      <path d={joints} strokeWidth={1.4} />
      {/* Jamb blocks down both sides. */}
      <path d={range(6).map((i) => `M394 ${676 + i * 32}H418M582 ${676 + i * 32}H606`).join('')} strokeWidth={1.4} />
      <path d="M486 536L514 536L511 566L489 566Z" className="sg-o-lime" strokeWidth={2} />
      <path d="M500 543L504 551L500 559L496 551Z" fill="currentColor" stroke="none" />
    </g>
  );
}

/** Stone surround of the side door: a low segmental arch with a keystone and jamb blocks. */
function SideSurround() {
  return (
    <g>
      <path fillRule="evenodd" className="sg-o-lime" strokeWidth={2}
        d="M679 860V650Q748 618 817 650V860ZM693 860V664Q748 640 803 664V860Z" />
      <path d="M679 690H693M803 690H817M679 734H693M803 734H817M679 778H693M803 778H817M679 822H693M803 822H817M701 658L694 645M795 658L802 645M722 651L719 637M774 651L777 637" strokeWidth={1.3} />
      <path d="M738 630H758L755 654H741Z" className="sg-o-lime" strokeWidth={1.8} />
    </g>
  );
}

/** A wrought-iron wall lantern on a scrolled bracket; lit unless `dark`. */
function Lantern({ dark }: { dark?: boolean }) {
  return (
    <g transform="translate(856 676)">
      {!dark && <circle cx={0} cy={30} r={34} className="sg-o-lamp sg-halo" stroke="none" />}
      <path d={volute([-26, 0], [-12, -2], [-6, 8], 6, -90, 1)} className="sg-s-iron" strokeWidth={2.2} />
      <path d="M-28 -8V8M-28 0H0V10" className="sg-s-iron" strokeWidth={2.6} />
      <path d="M-11 18L0 10L11 18Z" className="sg-o-iron" stroke="none" />
      <path d="M-9 18H9L7 46H-7Z" className={dark ? 'sg-o-glass' : 'sg-o-lamp'} strokeWidth={1.6} />
      <path d="M0 18V46M-8 32H8" className="sg-s-iron" strokeWidth={1.2} />
      <path d="M-10 46H10L6 52H-6Z" className="sg-o-iron" stroke="none" />
    </g>
  );
}

/** A small lettered tablet over a door (or the ground-floor window): lime panel, scratched double frame, a dot at each end. */
export function DoorSign({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} className="sg-o-lime" strokeWidth={2.2} />
      <rect x={x + 5} y={y + 5} width={w - 10} height={h - 10} strokeWidth={1} />
      <circle cx={x + 13} cy={y + h / 2} r={2.6} fill="currentColor" stroke="none" />
      <circle cx={x + w - 13} cy={y + h / 2} r={2.6} fill="currentColor" stroke="none" />
    </g>
  );
}

/**
 * The house without its two door leaves (those are drawn by MainDoorArt and SideDoorArt). `signs` adds the empty
 * tablets over the doors for the scene to letter.
 */
export function HouseArt({ sideLocked, signs, className }: { sideLocked?: boolean; signs?: boolean; className?: string }) {
  const quoins = range(10).map((i) => ({ y: 262 + i * 58, long: i % 2 === 0 }));
  return (
    <svg viewBox={`0 ${HOUSE.top} ${HOUSE.w} ${HOUSE.bottom - HOUSE.top}`} className={`sg-house-art ${className ?? ''}`} aria-hidden fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
      <WinterSky />
      {/* Wide and deep, so the snow reaches the edges of any scene (the scene clips it). */}
      <rect x={-3000} y={HOUSE.ground} width={7000} height={3000} className="sg-o-snow" stroke="none" />
      <WinterGround />
      <rect x={0} y={240} width={1000} height={620} className="sg-o-wall" stroke="none" />
      {quoins.map(({ y, long }) => (
        <g key={y} className="sg-o-plaster">
          <rect x={10} y={y} width={long ? 78 : 46} height={50} />
          <rect x={long ? 912 : 944} y={y} width={long ? 78 : 46} height={50} />
        </g>
      ))}
      {/* The MapTiler mark in the middle of the gable, on the centre line under the apex. */}
      <GableGlyph sunY={160} emblem={<MapTilerSgraffito scale={2.3} />} />
      <RoofSnow />
      {/* Dentil band under the eaves. */}
      <rect x={0} y={252} width={1000} height={26} className="sg-o-lime" stroke="none" />
      {range(46).map((i) => <rect key={i} x={32 + i * 20.6} y={262} width={11} height={10} fill="currentColor" stroke="none" />)}
      <g className="sg-win-1" transform="translate(104 334) scale(1.6)" strokeWidth={1.4}><WindowGlyph /></g>
      <g className="sg-win-2" transform="translate(704 334) scale(1.6)" strokeWidth={1.4}><WindowGlyph /></g>
      {/* Inscription plaque with its cornice and a small pediment, clear of both windows; the text is HTML. */}
      <rect x={350} y={322} width={300} height={104} className="sg-o-lime" strokeWidth={3} />
      <rect x={360} y={332} width={280} height={84} strokeWidth={1.6} />
      <path d="M342 322H658L642 304H358Z" className="sg-o-lime" />
      {range(14).map((i) => <rect key={i} x={365 + i * 20.5} y={310} width={10} height={9} fill="currentColor" stroke="none" />)}
      <path d="M480 304L500 282 520 304Z" className="sg-o-lime" />
      <circle cx={500} cy={296} r={3.4} fill="currentColor" stroke="none" />
      {/* Main door: fluted pilasters with capitals, the stone arch. */}
      <path d="M378 860V628M366 860V628M622 860V628M634 860V628" strokeWidth={2.4} />
      <path d="M356 628H388V612H356ZM612 628H644V612H612Z" className="sg-o-lime" />
      <MainSurround />
      {/* The ground-floor window left of the main door is drawn by GroundWindow, so its shutters can open. */}
      {signs && <><DoorSign {...HOUSE.mainSign} /><DoorSign {...HOUSE.sideSign} /></>}
      {/* Side door: stone surround and lantern; the lantern is out while the door is locked. */}
      <g className={sideLocked ? 'sg-side-frame sg-locked' : 'sg-side-frame'} transform={`translate(${SIDE_SHIFT} 0)`}>
        <SideSurround />
        <Lantern dark={sideLocked} />
      </g>
    </svg>
  );
}

/** Rows of nail heads along a line, the studs of an Engadine door. */
function Studs({ x1, y1, x2, y2, n }: { x1: number; y1: number; x2: number; y2: number; n: number }) {
  return <>{range(n).map((i) => <circle key={i} cx={x1 + ((x2 - x1) * i) / (n - 1)} cy={y1 + ((y2 - y1) * i) / (n - 1)} r={1.7} className="sg-o-stud" />)}</>;
}

/** A raised panel with a carved lozenge and a small rosette, studs along its top. */
function Panel({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const cx = x + w / 2, cy = y + h / 2;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} className="sg-o-larch-light" strokeWidth={1.4} />
      <rect x={x + 5} y={y + 5} width={w - 10} height={h - 10} className="sg-s-larch" strokeWidth={1} />
      <path d={`M${cx} ${y + 10}L${x + w - 10} ${cy}L${cx} ${y + h - 10}L${x + 10} ${cy}Z`} className="sg-o-larch" strokeWidth={1.4} />
      <path d={`M${cx} ${y + 18}L${x + w - 18} ${cy}L${cx} ${y + h - 18}L${x + 18} ${cy}Z`} className="sg-s-lime" strokeWidth={1} />
      <circle cx={cx} cy={cy} r={4} className="sg-o-stud" />
      <Studs x1={x + 3} y1={y - 6} x2={x + w - 3} y2={y - 6} n={6} />
    </g>
  );
}

/** Strap hinge with a curled end, from the hinge side (x 0) into the leaf. */
function StrapHinge({ y, len }: { y: number; len: number }) {
  return (
    <g>
      <path d={`M0 ${y - 4}H${len - 10}L${len} ${y}L${len - 10} ${y + 4}H0Z`} className="sg-o-iron" stroke="none" />
      <path d={volute([len - 4, y], [len + 4, y - 6], [len - 2, y - 10], 4, 0, -1, 1)} className="sg-s-iron" strokeWidth={1.8} />
      <circle cx={8} cy={y} r={1.4} className="sg-o-stud" />
      <circle cx={len - 18} cy={y} r={1.4} className="sg-o-stud" />
    </g>
  );
}

/** One leaf of the main door (the left one; the right one is its mirror), 82 × 207 from y 89. */
function MainLeaf({ extra }: { extra?: ReactNode }) {
  return (
    <g>
      <rect x={0} y={89} width={82} height={207} className="sg-o-larch" strokeWidth={1.6} />
      <Panel x={11} y={106} w={60} h={78} />
      <Panel x={11} y={208} w={60} h={78} />
      <StrapHinge y={120} len={46} />
      <StrapHinge y={272} len={46} />
      <path d="M80 89V296" className="sg-s-larch" strokeWidth={2} />
      {extra}
    </g>
  );
}

/**
 * The arched main door (box HOUSE.mainDoor): a lamplit fanlight with radiating bars over two larch leaves with
 * carved lozenge panels, studs, strap hinges and a knocker. The leaves swing open on hover (see _scenes.scss).
 */
export function MainDoorArt() {
  const spokes = range(7).map((i) => { const [x, y] = polar(80, -90 + (i + 1) * 22.5); return `M82 84L${82 + x} ${84 + y}`; }).join('');
  return (
    <svg viewBox="0 0 164 296" className="sg-door-art" aria-hidden fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
      <path d="M0 296V82A82 82 0 0 1 164 82V296Z" className="sg-door-inside" stroke="none" />
      {/* Fanlight: fixed glazing above the transom. */}
      <path d="M0 84V82A82 82 0 0 1 164 82V84Z" className="sg-o-lamp" />
      <path d={spokes} className="sg-s-larch" strokeWidth={2.4} />
      <path d="M30 84A52 52 0 0 1 134 84" className="sg-s-larch" strokeWidth={1.6} />
      <path d="M66 84A16 16 0 0 1 98 84Z" className="sg-o-larch" strokeWidth={1.6} />
      <path d="M2 82A80 80 0 0 1 162 82" className="sg-s-larch" strokeWidth={4} />
      <rect x={0} y={82} width={164} height={8} className="sg-o-iron" stroke="none" />
      <g className="sg-leaf sg-leaf-l">
        <MainLeaf extra={<><rect x={66} y={190} width={8} height={14} rx={1.5} className="sg-o-iron" stroke="none" /><circle cx={70} cy={195} r={1.4} className="sg-o-stud" /></>} />
      </g>
      <g className="sg-leaf sg-leaf-r">
        <g transform="translate(164 0) scale(-1 1)">
          <MainLeaf extra={<g><circle cx={64} cy={186} r={4.5} className="sg-o-iron" stroke="none" /><circle cx={64} cy={198} r={9} className="sg-s-iron" strokeWidth={2.6} /></g>} />
        </g>
      </g>
    </svg>
  );
}

/**
 * The side door leaf (box HOUSE.sideDoor): painted boards laid in a herringbone under a small barred window, iron
 * strap hinges, a lock plate and ring pull. Locked: greyed out, with a heavy iron bar across the door and a big padlock.
 */
export function SideDoorArt({ locked }: { locked?: boolean }) {
  const clip = `${useId().replace(/[^a-zA-Z0-9_-]/g, '')}-field`;
  const chevrons = range(10).map((i) => `M12 ${84 + i * 12}L55 ${102 + i * 12}L98 ${84 + i * 12}`).join('');
  return (
    <svg viewBox="0 0 110 214" className="sg-door-art" aria-hidden fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
      <defs><clipPath id={clip}><rect x={10} y={82} width={90} height={124} /></clipPath></defs>
      <path d="M0 214V18Q55 -6 110 18V214Z" className="sg-door-inside sg-door-inside-lamp" stroke="none" />
      <g className="sg-leaf sg-leaf-l">
        <path d="M1 214V18Q55 -5 109 18V214Z" className="sg-side-leaf" strokeWidth={1.6} />
        {/* Barred window with a little rosette where the bars cross. */}
        <rect x={32} y={24} width={46} height={44} className={locked ? 'sg-o-glass' : 'sg-o-lamp'} strokeWidth={1.6} />
        <path d="M32 24L78 68M78 24L32 68M55 24V68M32 46H78" className="sg-s-iron" strokeWidth={2} />
        <circle cx={55} cy={46} r={5} className="sg-o-iron" stroke="none" />
        <circle cx={55} cy={46} r={1.6} className="sg-o-stud" />
        {/* Herringbone boards in a framed field. */}
        <path d={chevrons} clipPath={`url(#${clip})`} className="sg-s-board" strokeWidth={1.2} />
        <path d="M55 82V206" className="sg-s-board" strokeWidth={1.2} />
        <rect x={10} y={82} width={90} height={124} className="sg-s-board" strokeWidth={1.6} />
        <StrapHinge y={40} len={30} />
        <StrapHinge y={186} len={56} />
        {!locked && (
          <>
            <rect x={80} y={116} width={14} height={28} rx={2} className="sg-o-iron" stroke="none" />
            <path d="M87 121.6a2.4 2.4 0 1 1 -0.01 0L89 132H85Z" className="sg-o-stud" stroke="none" />
            <circle cx={87} cy={158} r={7} className="sg-s-iron" strokeWidth={2.4} />
          </>
        )}
        {locked && (
          // A heavy iron bar across the whole door, reaching into the stone jambs, held by two staples and a big
          // padlock hanging from it. It stays black while the rest of the door goes grey.
          <g className="sg-padlock">
            <rect x={-12} y={104} width={134} height={13} rx={2} className="sg-o-iron" stroke="none" />
            {[-6, 116].map((x) => <circle key={x} cx={x} cy={110.5} r={2.6} className="sg-o-stud" />)}
            {[14, 92].map((x) => (
              <g key={x}>
                <path d={`M${x - 7} 102V98H${x + 7}V102`} className="sg-s-iron" strokeWidth={3.4} />
                <path d={`M${x - 7} 119V123H${x + 7}V119`} className="sg-s-iron" strokeWidth={3.4} />
              </g>
            ))}
            <path d="M60 132V120A12 12 0 0 1 84 120V132" className="sg-s-iron" strokeWidth={5} />
            <rect x={52} y={128} width={40} height={32} rx={5} className="sg-o-iron" stroke="none" />
            <rect x={56} y={132} width={32} height={24} rx={3} className="sg-s-lime" strokeWidth={1.2} opacity={0.35} />
            <path d="M72 138.6a3.4 3.4 0 1 1 -0.01 0L74.6 151H69.4Z" className="sg-o-stud" stroke="none" />
          </g>
        )}
      </g>
    </svg>
  );
}

/**
 * The ground-floor window (box HOUSE.groundWindow, the window in its lower 202 units): the same surround as the upper
 * windows, with larch shutters closed over the panes. In the button form they swing open on their outer hinges on
 * hover and keyboard focus (_scenes.scss).
 */
export function ShutteredWindowArt() {
  const slats = (x0: number) => [6, 12, 18, 24, 30, 36, 42, 48].map((dy) => `M${x0 + 3} ${44 + dy}H${x0 + 23}`).join('');
  return (
    <svg viewBox="0 0 120 126" className="sg-window-art" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round">
      <path d="M14 22h92l6 -8H8Z" className="sg-o-lime" />
      <path d="M22 14l38 -12 38 12" />
      {range(11).map((i) => <rect key={i} x={13 + i * 8.6} y={23} width={5} height={5} fill="currentColor" stroke="none" />)}
      <rect x={20} y={32} width={80} height={76} className="sg-o-lime" />
      <rect x={34} y={44} width={52} height={52} className="sg-o-lamp sg-pane" />
      <path d="M60 44v52M34 70h52" className="sg-o-bar" strokeWidth={4} />
      <path d="M12 108h96l4 8H8Z" className="sg-o-lime" />
      <g className="sg-shutter sg-shutter-l">
        <rect x={34} y={42} width={26} height={58} className="sg-o-larch" />
        <path d={slats(34)} className="sg-o-bar" strokeWidth={1} />
      </g>
      <g className="sg-shutter sg-shutter-r">
        <rect x={60} y={42} width={26} height={58} className="sg-o-larch" />
        <path d={slats(60)} className="sg-o-bar" strokeWidth={1} />
      </g>
    </svg>
  );
}
