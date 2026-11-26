// Sgraffito ornaments drawn after the facade of Chasa Plan Grond (Scuol) and other Lower Engadine houses, plus a
// Scherenschnitt (Swiss paper-cut) frieze. Pure SVG: strokes use currentColor, lime fills use the .sg-o-* classes
// from src/theme/_sgraffito.scss, so every colour comes from the theme tokens. Decorative by default (aria-hidden).
import { Fragment, useId, type ReactNode } from 'react';
import { polar, range } from './geometry';

export interface OrnamentProps { size?: number; className?: string; title?: string }

export function Svg({ size = 48, className, title, viewBox = '-50 -50 100 100', children }: OrnamentProps & { viewBox?: string; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox={viewBox} className={`sg-ornament ${className ?? ''}`} role={title ? 'img' : undefined}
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
  const R = 38;
  const petals = range(6).map((i) => {
    const [x, y] = polar(R, i * 60);
    return `M0 0A${R} ${R} 0 0 1 ${x} ${y}A${R} ${R} 0 0 1 0 0Z`;
  }).join('');
  return (
    <Svg {...props}>
      <circle r={46} className="sg-o-lime" />
      <circle r={42} />
      <path d={petals} fill={filled ? 'currentColor' : 'none'} />
      <circle r={4} fill="currentColor" />
    </Svg>
  );
}

/** Whirl rosette (Wirbelrad) from beside the door: twelve curved blades turning in a ring. */
export function WhirlRosette(props: OrnamentProps) {
  const blades = range(12).map((i) => {
    const [x, y] = polar(40, i * 30);
    return `M0 0A20 20 0 0 1 ${x} ${y}`;
  }).join('');
  return (
    <Svg {...props}>
      <circle r={46} className="sg-o-lime" />
      <circle r={42} />
      <path d={blades} />
      <circle r={5} fill="currentColor" />
    </Svg>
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
      <path d="M14 22h92l6 -8H8Z" className="sg-o-lime" />
      <path d="M22 14l38 -12 38 12" />
      {range(11).map((i) => <rect key={i} x={13 + i * 8.6} y={23} width={5} height={5} fill="currentColor" stroke="none" />)}
      <rect x={20} y={32} width={80} height={76} className="sg-o-lime" />
      <rect x={34} y={44} width={52} height={52} className="sg-o-lamp" />
      <path d="M60 44v52M34 70h52" className="sg-o-bar" strokeWidth={4} />
      <rect x={4} y={42} width={28} height={58} className="sg-o-larch" />
      <rect x={88} y={42} width={28} height={58} className="sg-o-larch" />
      <path d="M11 48v46M18 48v46M25 48v46M95 48v46M102 48v46M109 48v46" className="sg-o-bar" strokeWidth={1} />
      <path d="M12 108h96l4 8H8Z" className="sg-o-lime" />
    </svg>
  );
}

/** Text carved like a facade date: "A◇D◇1◇6◇9◇7◇9". Every character is separated by a small ornament. */
export function DateLine({ text, className }: { text: string; className?: string }) {
  const chars = [...text.replace(/\s+/g, '')];
  return (
    <div className={`sg-dateline ${className ?? ''}`} aria-label={text} role="img">
      {chars.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <svg width={12} height={12} viewBox="-6 -6 12 12" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.1}>
              {i % 2 ? <path d="M0 -5L5 0L0 5L-5 0Z M0 -1.6L1.6 0L0 1.6L-1.6 0Z" /> : <><circle r={4.6} /><circle r={1.6} fill="currentColor" /></>}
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
 * Herdsmen and belled cows walk towards the house from both sides between fir trees and hearts.
 */
export function AlpFrieze({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '');
  const ref = (n: string) => `#${id}-${n}`;
  return (
    <svg viewBox="0 0 1200 72" className={`sg-frieze ${className ?? ''}`} aria-hidden fill="currentColor" preserveAspectRatio="xMidYMax meet">
      <defs>
        <g id={`${id}-cow`}>
          <rect x={6} y={10} width={38} height={17} rx={7} />
          <path d="M40 13L50 6L57 9L58 14L54 16L46 21Z" />
          <path d="M49 7L45 1L52 5ZM54 7L57 1L57 8Z" />
          <rect x={9} y={24} width={4} height={14} /><rect x={16} y={24} width={4} height={14} />
          <rect x={33} y={24} width={4} height={14} /><rect x={39} y={24} width={4} height={14} />
          <path d="M7 12Q0 18 3 29L5.5 29Q3 19 9 14Z" />
          <path d="M43 20L48 20L49.5 26L41.5 26Z" />
          <ellipse cx={26} cy={27} rx={4} ry={3} />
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
          <use href={ref('fir')} x={18} y={30} /><use href={ref('fir')} x={44} y={22} />
          <use href={ref('heart')} x={84} y={44} />
          <use href={ref('senn')} x={110} y={30} /><use href={ref('cow')} x={136} y={30} /><use href={ref('cow')} x={198} y={30} />
          <use href={ref('fir')} x={262} y={30} />
          <use href={ref('bird')} x={300} y={12} />
          <use href={ref('heart')} x={296} y={44} />
          <use href={ref('senn')} x={322} y={30} /><use href={ref('cow')} x={348} y={30} /><use href={ref('cow')} x={410} y={30} />
          <use href={ref('fir')} x={474} y={22} /><use href={ref('fir')} x={500} y={30} />
          <use href={ref('heart')} x={530} y={44} />
          <use href={ref('bird')} x={516} y={4} />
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
    <svg viewBox="0 0 1000 240" className={`sg-gable ${className ?? ''}`} aria-hidden fill="none" stroke="currentColor" strokeWidth={1.6}>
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
      <g transform="translate(500 96)">
        <circle r={50} className="sg-o-wall" stroke="none" />
        <SunGlyph teeth lit />
      </g>
    </svg>
  );
}

/** Sun wheel geometry without its own <svg>, shared by SunRosette and FacadeGable. */
function SunGlyph({ teeth, lit }: { teeth?: boolean; lit?: boolean }) {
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
