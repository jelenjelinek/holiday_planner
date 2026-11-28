// Sgraffito ornaments drawn after the facade of Chasa Plan Grond (Scuol) and other Lower Engadine houses, plus a
// Scherenschnitt (Swiss paper-cut) frieze. Pure SVG: strokes use currentColor, lime fills use the .sg-o-* classes
// from src/theme/_sgraffito.scss, so every colour comes from the theme tokens. Decorative by default (aria-hidden).
import { Fragment, useId, type ReactNode } from 'react';
import { polar, range } from './geometry';

export interface OrnamentProps { size?: number; className?: string; title?: string }

export function Svg({ size = 48, height, className, title, viewBox = '-50 -50 100 100', children }: OrnamentProps & { height?: number; viewBox?: string; children: ReactNode }) {
  return (
    <svg width={size} height={height ?? size} viewBox={viewBox} className={`sg-ornament ${className ?? ''}`} role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round">
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

/** Pointed sun wheel from the gable top: triangular rays, a toothed ring and the vent hole in the middle. */
export function SunRosette(props: OrnamentProps) {
  return <Svg {...props}><SunGlyph teeth /></Svg>;
}

/** Compass-drawn six-petal rosette (hexafoil), the oldest house-blessing sign on Engadine walls. */
export function Hexafoil({ filled, ...props }: OrnamentProps & { filled?: boolean }) {
  return <Svg {...props}><HexafoilGlyph filled={filled} /></Svg>;
}

/** Hexafoil geometry without its own <svg> (radius 46 around 0,0), for larger drawings such as the facade. */
export function HexafoilGlyph({ filled }: { filled?: boolean }) {
  const R = 38;
  const petals = range(6).map((i) => {
    const [x, y] = polar(R, i * 60);
    return `M0 0A${R} ${R} 0 0 1 ${x} ${y}A${R} ${R} 0 0 1 0 0Z`;
  }).join('');
  return (
    <g>
      <circle r={46} className="sg-o-lime" />
      <circle r={42} />
      <path d={petals} fill={filled ? 'currentColor' : 'none'} />
      <circle r={4} fill="currentColor" />
    </g>
  );
}

/** Whirl rosette (Wirbelrad) from beside the door: twelve curved blades turning in a ring. */
export function WhirlRosette(props: OrnamentProps) {
  return <Svg {...props}><WhirlGlyph /></Svg>;
}

/** Whirl rosette geometry without its own <svg> (radius 46 around 0,0). */
export function WhirlGlyph() {
  const blades = range(12).map((i) => {
    const [x, y] = polar(40, i * 30);
    return `M0 0A20 20 0 0 1 ${x} ${y}`;
  }).join('');
  return (
    <g>
      <circle r={46} className="sg-o-lime" />
      <circle r={42} />
      <path d={blades} />
      <circle r={5} fill="currentColor" />
    </g>
  );
}

/** Edelweiss: ten felted bracts around a cluster of little flower heads. */
export function Edelweiss(props: OrnamentProps) {
  const bracts = range(10).map((i) => {
    const long = i % 2 === 0 ? 44 : 34;
    return <path key={i} transform={`rotate(${i * 36})`} d={`M0 -9C7 -${long * 0.45} 6 -${long * 0.8} 0 -${long}C-6 -${long * 0.8} -7 -${long * 0.45} 0 -9Z`} className="sg-o-lime" />;
  });
  const heads = [[0, 0], ...range(6).map((i) => polar(8, i * 60))];
  return (
    <Svg {...props}>
      {bracts}
      {range(10).map((i) => <path key={i} transform={`rotate(${i * 36})`} d="M0 -12V-24" strokeWidth={0.8} />)}
      {heads.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3.4} fill="currentColor" />)}
    </Svg>
  );
}

/** A small Engadine window: lime surround with cornice, larch shutters, lamplit panes. */
export function EngadinWindow({ size = 96, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size * 1.05} viewBox="0 0 120 126" className={`sg-ornament ${className ?? ''}`} aria-hidden
      fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round">
      <WindowGlyph />
    </svg>
  );
}

/** Window geometry without its own <svg> (120 × 126 from 0,0). `dark` leaves the panes unlit. */
export function WindowGlyph({ dark }: { dark?: boolean }) {
  return (
    <g>
      <path d="M14 22h92l6 -8H8Z" className="sg-o-lime" />
      <path d="M22 14l38 -12 38 12" />
      {range(11).map((i) => <rect key={i} x={13 + i * 8.6} y={23} width={5} height={5} fill="currentColor" stroke="none" />)}
      <rect x={20} y={32} width={80} height={76} className="sg-o-lime" />
      <rect x={34} y={44} width={52} height={52} className={dark ? 'sg-o-glass sg-pane' : 'sg-o-lamp sg-pane'} />
      <path d="M60 44v52M34 70h52" className="sg-o-bar" strokeWidth={4} />
      <rect x={4} y={42} width={28} height={58} className="sg-o-larch" />
      <rect x={88} y={42} width={28} height={58} className="sg-o-larch" />
      <path d="M11 48v46M18 48v46M25 48v46M95 48v46M102 48v46M109 48v46" className="sg-o-bar" strokeWidth={1} />
      <path d="M12 108h96l4 8H8Z" className="sg-o-lime" />
    </g>
  );
}

/** Four little signs between carved characters, in the order of the facade date "A◎D◈1✺9✦7◎9". */
const DATE_SIGNS = [
  <><circle r={4.6} /><circle r={1.6} fill="currentColor" /></>,
  <path d="M0 -5L5 0L0 5L-5 0Z M0 -1.6L1.6 0L0 1.6L-1.6 0Z" />,
  <><circle r={2.6} /><path d="M0 -5.4V-3.6M0 3.6V5.4M-5.4 0H-3.6M3.6 0H5.4M-3.8 -3.8L-2.6 -2.6M2.6 2.6L3.8 3.8M-3.8 3.8L-2.6 2.6M2.6 -2.6L3.8 -3.8" /><circle r={1} fill="currentColor" /></>,
  <path d="M0 -5.4L1.3 -1.3L5.4 0L1.3 1.3L0 5.4L-1.3 1.3L-5.4 0L-1.3 -1.3Z" />,
];

/** Text carved like a facade date: "A◎D◈2✺0✦2◎6". Every character is separated by a small ornament. */
export function DateLine({ text, className }: { text: string; className?: string }) {
  const chars = [...text.replace(/\s+/g, '')];
  return (
    <div className={`sg-dateline ${className ?? ''}`} aria-label={text} role="img">
      {chars.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <svg width={12} height={12} viewBox="-6 -6 12 12" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.1}>
              {DATE_SIGNS[(i - 1) % DATE_SIGNS.length]}
            </svg>
          )}
          <span aria-hidden>{c}</span>
        </Fragment>
      ))}
    </div>
  );
}

/** Framed inscription tablet with cornice and finial, like the house name and motto panels on the facade. */
export function Plaque({ children, sub, className, as: Tag = 'div' }: { children: ReactNode; sub?: ReactNode; className?: string; as?: 'div' | 'h1' | 'h2' }) {
  return (
    <Tag className={`sg-plaque ${className ?? ''}`}>
      <span className="sg-plaque-main">{children}</span>
      {sub && <span className="sg-plaque-sub">{sub}</span>}
    </Tag>
  );
}

/** Loading indicator: a slowly turning whirl rosette. */
export function SgSpinner({ label }: { label: string }) {
  return (
    <div className="sg-spinner" role="status">
      <WhirlRosette size={44} className="sg-spin" />
      <span className="visually-hidden">{label}</span>
    </div>
  );
}

/**
 * Scherenschnitt frieze: an alpine procession (Alpaufzug) cut from paper, mirrored around an Engadine house.
 * Herdsmen and belled cows walk towards the house from both sides; ibexes stand between fir trees and hearts.
 */
export function AlpFrieze({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '');
  const ref = (n: string) => `#${id}-${n}`;
  return (
    <svg viewBox="0 0 1200 72" className={`sg-frieze ${className ?? ''}`} aria-hidden fill="currentColor" preserveAspectRatio="xMidYMax meet">
      <defs>
        {/* Cow facing right (64 × 40): dipped back, horned head, dewlap with a bell, udder, tufted tail, hooves at y 40. */}
        <g id={`${id}-cow`}>
          <path d="M8 12C14 9 30 11 40 9C44 8 48 9 51 12L54 11C56 11 57.5 12 58.5 13.5L63 20C64.4 21.6 64 24 61.5 25L58 25.4C56.5 25.4 55 24.5 54 23.2C52 24.6 50 26 47.5 27L46.3 30L46.8 39.6H43.6L43 31.5L41 31.5L41 39.6H37.8L38 29.4C33 31 26 31 22.4 30.4C21.6 33.4 19.4 34.4 18 30.6L17.2 30.6L17.2 39.6H14L13.8 31.4L12.8 31.4L12 39.6H8.8L9.4 27C7.4 24 7.2 18 8 12Z" />
          <path d="M53.4 11.4C53 7.4 55.6 5 59.4 5.6C56.6 6.8 55.4 8.8 55.6 11.2Z" />
          <path d="M52.6 13.6L47.4 12.4L51.4 15.6Z" />
          <path d="M8.6 13C5 16 4.4 22 5 29H3.6C3 22 3.6 15 7.6 12Z" />
          <path d="M4.3 28C2 31 3 34 4.3 35.4C5.6 34 6.6 31 4.3 28Z" />
          <path d="M49 25.6H53.4L54.4 30.6H48Z" />
        </g>
        {/* Alpine ibex facing right (about 56 × 43, hooves at y 38): stocky body, short neck, beard and thick
            swept-back horns with ridges along the front edge. Graubünden's heraldic animal. */}
        <g id={`${id}-ibex`}>
          <path d="M9 17C14 14 28 15 36 13C39 12 41 9 43 7L46 6C48 6 50 7.2 51 8.4L54.6 11C55 12.4 54.2 13.4 52.8 13.6L50.6 13.8L50 18L48.4 14.2C46.6 15.4 45 17 43.6 18.6L42.6 24L43 38H40.8L40 28H39.2L38.8 38H36.6L36.8 26.6C30 28.4 22 28.4 17.4 27L16.6 38H14.4L14.6 28.4H13.6L11.6 38H9.4L10.4 25.4C7.8 23 7.6 19.4 9 17Z" />
          <path d="M44.4 7.6C42.6 -1.6 33.6 -5 25.8 2.6C33 -0.4 40.6 1.4 47.6 7Z" />
          <circle cx={43.2} cy={3} r={1.1} /><circle cx={41.1} cy={0.4} r={1.1} /><circle cx={38.4} cy={-1.4} r={1.1} />
          <circle cx={35.2} cy={-2.1} r={1} /><circle cx={31.8} cy={-1.7} r={0.9} />
          <path d="M45.4 8.6L41.8 10.6L45.8 11Z" />
          <path d="M9.4 17.4L5.8 14.6L7.8 19.4Z" />
        </g>
        <g id={`${id}-senn`}>
          <circle cx={9} cy={8} r={4} />
          <path d="M2 4.5h14v1.6H2ZM5 4.5Q9 -1 13 4.5Z" />
          <path d="M3 13Q9 10 15 13L16 26H2Z" />
          <rect x={4} y={26} width={3.6} height={12} /><rect x={10.4} y={26} width={3.6} height={12} />
          <path d="M19 6L21 6L20 38L18.4 38Z" />
          <path d="M15 14L19 9L20 10.5L16 16Z" />
        </g>
        <path id={`${id}-fir`} d="M11 0L17 10H14L19.5 19H15.5L22 30H12.4V38H9.6V30H0L6.5 19H2.5L8 10H5Z" />
        <path id={`${id}-heart`} d="M6 11L1 5.5A3 3 0 0 1 6 2A3 3 0 0 1 11 5.5Z" />
        <path id={`${id}-bird`} d="M0 4Q4 0 8 3Q12 0 16 4Q12 2.5 8 6Q4 2.5 0 4Z" />
        <g id={`${id}-half`}>
          <use href={ref('fir')} x={14} y={30} /><use href={ref('fir')} x={38} y={22} />
          <use href={ref('heart')} x={66} y={44} />
          <use href={ref('ibex')} x={86} y={30} />
          <use href={ref('fir')} x={142} y={30} />
          <use href={ref('senn')} x={168} y={30} /><use href={ref('cow')} x={190} y={28} /><use href={ref('cow')} x={258} y={28} />
          <use href={ref('bird')} x={236} y={8} />
          <use href={ref('heart')} x={328} y={44} />
          <use href={ref('ibex')} x={350} y={30} />
          <use href={ref('fir')} x={414} y={30} /><use href={ref('fir')} x={438} y={22} />
          <use href={ref('bird')} x={470} y={4} />
          <use href={ref('heart')} x={468} y={44} />
          <use href={ref('fir')} x={494} y={30} />
          <use href={ref('heart')} x={528} y={44} />
        </g>
      </defs>
      <use href={ref('half')} />
      <use href={ref('half')} transform="translate(1200 0) scale(-1 1)" />
      <path fillRule="evenodd" d="M552 34L600 6L648 34H643V68H557V34ZM592 68V58A8 8 0 0 1 608 58V68ZM568 42H578V50H568ZM622 42H632V50H622ZM596 22A4 4 0 1 0 604 22A4 4 0 1 0 596 22Z" />
      <rect x={0} y={68} width={1200} height={4} />
    </svg>
  );
}

/**
 * The gable of an Engadine house at night: larch roof with rafter ends, a running-wave band under both slopes and
 * the sun wheel at the top. Drawn 1000 × 240 so it sits on a 1000px wide wall (login page).
 */
export function FacadeGable({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1000 240" className={`sg-gable ${className ?? ''}`} aria-hidden fill="none" stroke="currentColor" strokeWidth={1.6}>
      <GableGlyph />
    </svg>
  );
}

/**
 * Gable geometry without its own <svg> (1000 × 240 from 0,0, the roof overhangs a little), for the house facade.
 * The sun wheel sits on the centre line at `sunY`; pass `emblem` to draw something else there instead.
 */
export function GableGlyph({ sunY = 96, emblem }: { sunY?: number; emblem?: ReactNode }) {
  const id = useId().replace(/:/g, '');
  const slope = 544.7, angle = 23.36; // apex (500,24) to eave (0,240)
  const band = (
    <g clipPath={`url(#${id}-half)`}>
      <g transform={`translate(0 240) rotate(-${angle})`}>
        {range(7).map((i) => <rect key={i} x={30 + i * 78} y={0} width={10} height={14} className="sg-o-rafter" stroke="none" />)}
        <rect x={0} y={20} width={slope} height={18} className="sg-o-lime" stroke="none" />
        <rect x={0} y={20} width={slope} height={18} fill={`url(#${id}-wave)`} stroke="none" />
      </g>
    </g>
  );
  return (
    <g>
      <defs>
        <pattern id={`${id}-wave`} width={24} height={18} patternUnits="userSpaceOnUse">
          <path d="M0 1.5H24M0 16.5H24M5 4.5A7 7 0 0 0 19 4.5" strokeWidth={1.4} />
          <circle cx={0} cy={6} r={1.7} fill="currentColor" stroke="none" />
          <circle cx={24} cy={6} r={1.7} fill="currentColor" stroke="none" />
        </pattern>
        <clipPath id={`${id}-half`}><path d="M0 240L500 24V240Z" /></clipPath>
      </defs>
      <path d="M0 240L500 24L1000 240Z" className="sg-o-wall" stroke="none" />
      {band}
      <g transform="translate(1000 0) scale(-1 1)">{band}</g>
      <path d="M-28 254L500 0L1028 254L1000 240L500 24L0 240Z" className="sg-o-larch" stroke="none" />
      <path d="M-14 247L500 12L1014 247" className="sg-o-bar" strokeWidth={1.2} />
      <g transform={`translate(500 ${sunY})`}>
        {emblem ?? <><circle r={50} className="sg-o-wall" stroke="none" /><SunGlyph teeth lit /></>}
      </g>
    </g>
  );
}

/** Sun wheel geometry without its own <svg>, shared by SunRosette, FacadeGable and the house facade. */
export function SunGlyph({ teeth, lit }: { teeth?: boolean; lit?: boolean }) {
  const rays = range(16).map((i) => {
    const a = i * 22.5;
    const [x1, y1] = polar(27, a - 11.25), [x2, y2] = polar(47, a), [x3, y3] = polar(27, a + 11.25);
    return `M${x1} ${y1}L${x2} ${y2}L${x3} ${y3}`;
  }).join('');
  const ring = range(24).map((i) => {
    const a = i * 15;
    const [x1, y1] = polar(18, a - 4), [x2, y2] = polar(24, a), [x3, y3] = polar(18, a + 4);
    return `M${x1} ${y1}L${x2} ${y2}L${x3} ${y3}Z`;
  }).join('');
  return (
    <g>
      <path d={rays} className="sg-o-lime" />
      <circle r={27} className="sg-o-lime" />
      <circle r={24.5} />
      {teeth && <path d={ring} fill="currentColor" strokeWidth={0.6} />}
      <circle r={17} />
      <circle r={9} fill="currentColor" />
      <circle r={4} className={lit ? 'sg-o-lamp' : 'sg-o-lime'} stroke="none" />
    </g>
  );
}
