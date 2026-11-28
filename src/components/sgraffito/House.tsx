// The front of an Engadine house at night, after slide 1 of the presentation: larch gable with the sun wheel, a
// dentil band under the eaves, quoins, two shuttered windows, the inscription plaque, the arched main door and a
// smaller side door. Used by the crossroads and outro scenes. Drawn in a 1000 × 1000 box (facade 0–860, snow
// below); the scenes lay HTML (plaque text, door buttons) over it at the positions in HOUSE. Colours come from the
// .sg-o-* classes, so nothing here holds a colour value.
import { GableGlyph, HexafoilGlyph, WindowGlyph } from './Ornaments';
import { range } from './geometry';

/** Positions in the 1000 × 1000 drawing, for the HTML laid over it. */
export const HOUSE = {
  w: 1000, h: 1000, ground: 860,
  plaque: { x: 362, y: 332, w: 276, h: 84 },
  mainDoor: { x: 418, y: 564, w: 164, h: 296 },
  sideDoor: { x: 700, y: 660, w: 96, h: 200 },
};

/** CSS box (percentages of the drawing) for an element laid over the house. */
export function houseBox(r: { x: number; y: number; w: number; h: number }) {
  return { left: `${(r.x / HOUSE.w) * 100}%`, top: `${(r.y / HOUSE.h) * 100}%`, width: `${(r.w / HOUSE.w) * 100}%`, height: `${(r.h / HOUSE.h) * 100}%` };
}

/** The house without its two door leaves (those are drawn by MainDoorArt and SideDoorArt). */
export function HouseArt({ sideLocked, className }: { sideLocked?: boolean; className?: string }) {
  const quoins = range(10).map((i) => ({ y: 262 + i * 58, long: i % 2 === 0 }));
  return (
    <svg viewBox={`0 0 ${HOUSE.w} ${HOUSE.h}`} className={`sg-house-art ${className ?? ''}`} aria-hidden fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
      {/* Snow in front, with the path that forks to the two doors. */}
      {/* Wide and deep, so the snow reaches the edges of any scene (the scene clips it). */}
      <rect x={-3000} y={HOUSE.ground} width={7000} height={3000} className="sg-o-snow" stroke="none" />
      <path d="M420 1000C450 940 440 890 418 860H582C568 884 600 900 700 860H796C700 920 560 940 580 1000Z" className="sg-o-plaster sg-path" stroke="none" />
      <rect x={0} y={240} width={1000} height={620} className="sg-o-wall" stroke="none" />
      {quoins.map(({ y, long }) => (
        <g key={y} className="sg-o-plaster">
          <rect x={10} y={y} width={long ? 78 : 46} height={50} />
          <rect x={long ? 912 : 944} y={y} width={long ? 78 : 46} height={50} />
        </g>
      ))}
      <GableGlyph sunY={120} />
      {/* Dentil band under the eaves. */}
      <rect x={0} y={252} width={1000} height={26} className="sg-o-lime" stroke="none" />
      {range(46).map((i) => <rect key={i} x={32 + i * 20.6} y={262} width={11} height={10} fill="currentColor" stroke="none" />)}
      <g className="sg-win-1" transform="translate(150 330) scale(1.7)" strokeWidth={1.32}><WindowGlyph /></g>
      <g className="sg-win-2" transform="translate(646 330) scale(1.7)" strokeWidth={1.32}><WindowGlyph /></g>
      {/* Inscription plaque with its cornice and a small pediment; the text is HTML (see the scenes). */}
      <rect x={352} y={322} width={296} height={104} className="sg-o-lime" strokeWidth={3} />
      <rect x={362} y={332} width={276} height={84} strokeWidth={1.6} />
      <path d="M344 322H656L640 304H360Z" className="sg-o-lime" />
      {range(14).map((i) => <rect key={i} x={366 + i * 20} y={310} width={10} height={9} fill="currentColor" stroke="none" />)}
      <path d="M480 304L500 282 520 304Z" className="sg-o-lime" />
      <circle cx={500} cy={296} r={3.4} fill="currentColor" stroke="none" />
      {/* Main door: pediment with dentils, fluted pilasters with capitals, the larch arch. */}
      <path d="M380 536L500 504 620 536Z" className="sg-o-lime" />
      {range(12).map((i) => <rect key={i} x={386 + i * 20} y={540} width={10} height={9} fill="currentColor" stroke="none" />)}
      <path d="M380 860V628M366 860V628M620 860V628M634 860V628" strokeWidth={2.4} />
      <path d="M356 628H390V612H356ZM610 628H644V612H610Z" className="sg-o-lime" />
      <path d="M396 860V640A104 104 0 0 1 604 640V860Z" className="sg-o-larch" stroke="none" />
      <g transform="translate(250 740) scale(0.9)"><HexafoilGlyph /></g>
      {/* Side door: a plain frame under a small cornice; grey while it is locked. */}
      <g className={sideLocked ? 'sg-side-frame sg-locked' : 'sg-side-frame'}>
        <path d="M672 648H824L810 630H686Z" className="sg-o-lime" />
        {range(6).map((i) => <rect key={i} x={696 + i * 18} y={634} width={8} height={7} fill="currentColor" stroke="none" />)}
        <path d="M688 860V648H808V860H796V660H700V860Z" className="sg-frame" />
      </g>
    </svg>
  );
}

/** The two leaves of the arched main door (box HOUSE.mainDoor), lamplit glass with larch bars. */
export function MainDoorArt() {
  return (
    <svg viewBox="0 0 164 296" className="sg-door-art" aria-hidden fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
      <path d="M0 296V82A82 82 0 0 1 164 82V296Z" className="sg-door-inside" stroke="none" />
      <g className="sg-leaf sg-leaf-l">
        <path d="M0 296V82A82 82 0 0 1 82 0V296Z" className="sg-o-lamp" />
        <path d="M2 136H80M80 2V296" className="sg-o-bar" strokeWidth={5} />
        <circle cx={70} cy={190} r={3.5} fill="currentColor" stroke="none" />
      </g>
      <g className="sg-leaf sg-leaf-r">
        <path d="M82 0A82 82 0 0 1 164 82V296H82Z" className="sg-o-lamp" />
        <path d="M84 136H162M84 2V296" className="sg-o-bar" strokeWidth={5} />
        <circle cx={94} cy={190} r={3.5} fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}

/** The side door leaf (box HOUSE.sideDoor): a planked door with a small window; a padlock while it is locked. */
export function SideDoorArt({ locked }: { locked?: boolean }) {
  return (
    <svg viewBox="0 0 96 200" className="sg-door-art" aria-hidden fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
      <rect width={96} height={200} className="sg-door-inside sg-door-inside-lamp" stroke="none" />
      <g className="sg-leaf sg-leaf-l">
        <rect x={1} y={1} width={94} height={199} className="sg-o-lime sg-side-leaf" />
        <rect x={22} y={18} width={52} height={44} className={locked ? 'sg-o-glass' : 'sg-o-lamp'} />
        <path d="M48 18V62M22 40H74" className="sg-o-bar" strokeWidth={3} />
        <path d="M24 78V188M48 78V188M72 78V188" strokeWidth={1.2} opacity={0.6} />
        <path d="M12 74H84M12 192H84" strokeWidth={1.6} />
        {locked ? (
          <g transform="translate(74 124)" className="sg-padlock">
            <path d="M-7 0V-7A7 7 0 0 1 7 -7V0" strokeWidth={3} />
            <rect x={-10} y={0} width={20} height={16} rx={2} fill="currentColor" stroke="none" />
            <circle cx={0} cy={7} r={2.4} className="sg-o-lime" stroke="none" />
          </g>
        ) : <circle cx={80} cy={128} r={3.5} fill="currentColor" stroke="none" />}
      </g>
    </svg>
  );
}
