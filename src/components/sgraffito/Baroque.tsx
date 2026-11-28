// Baroque and floral sgraffito from Lower Engadine facades: scrolled window surrounds with red shutters, the little
// bird over a window, the flower vase of an inscription panel and the SATOR square knotted inside an interlace with
// vines (a gable ornament). Colours come from .sg-o-* (fill) and .sg-s-* (stroke) classes in _sgraffito.scss.
import { Fragment } from 'react';
import { Svg, type OrnamentProps } from './Ornaments';
import { bezierAt, leaf, range, volute } from './geometry';

/** A scratched double line: a dark stroke with a lime core, the typical outline of baroque sgraffito. */
export function Hollow({ d, w = 4, tone = 'ink' }: { d: string; w?: number; tone?: 'ink' | 'terra' | 'teal' }) {
  return (
    <>
      <path d={d} className={tone === 'ink' ? undefined : `sg-s-${tone}`} strokeWidth={w} strokeLinecap="round" />
      <path d={d} className="sg-s-lime" strokeWidth={w - 2.4} strokeLinecap="round" />
    </>
  );
}

const mirror = (width: number) => `translate(${width} 0) scale(-1 1)`;

// ---------- Scroll corners ----------

const CORNER_ARM = volute([64, 6], [34, 2], [20, 14], 9, -90, -1);
const CORNER_CURL = volute([52, 8], [46, 22], [36, 21], 5, 0, 1);

/** One top-left corner piece: two C-scrolls meeting at an acanthus leaf. */
function ScrollCorner({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 64 64" width={58} height={58} className={`sg-ornament sg-corner ${className}`} aria-hidden fill="none" stroke="currentColor">
      {[undefined, 'matrix(0 1 1 0 0 0)'].map((tr, i) => (
        <g key={i} transform={tr}><Hollow d={CORNER_ARM} /><Hollow d={CORNER_CURL} w={3.2} /></g>
      ))}
      <path d="M30 30C24 18 16 10 5 5C10 16 18 24 30 30Z" className="sg-o-lime" strokeWidth={1.4} />
      <path d="M27 27L9 9" strokeWidth={0.9} />
      <circle cx={36} cy={36} r={2.2} fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Four baroque scroll corners for a positioned container (add the .sg-scrolled class to it). */
export function ScrollCorners() {
  return <>{['tl', 'tr', 'bl', 'br'].map((p) => <ScrollCorner key={p} className={`sg-corner-${p}`} />)}</>;
}

// ---------- Bird ----------

/** The small bird scratched beside windows, facing right, about 60 × 32. */
function BirdGlyph() {
  return (
    <g strokeWidth={1.3}>
      <path d="M8 20C12 12 26 8 38 11C42 6 50 5 54 9L60 10L54 13C53 20 44 26 33 26C25 27 18 26 13 24L2 30L5 22L0 17Z" className="sg-o-lime" />
      <path d="M20 17C27 12 35 12 40 16C33 19 26 20 20 17Z" />
      <path d="M48 6L46 1M51 5L52 0M5 22L1 26M7 23L3 29" strokeWidth={1} />
      <circle cx={51} cy={9} r={1.3} fill="currentColor" stroke="none" />
    </g>
  );
}

export function Bird({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="-2 -2 64 36" width={size} height={size * 0.56} className={`sg-ornament ${className ?? ''}`} aria-hidden fill="none" stroke="currentColor">
      <BirdGlyph />
    </svg>
  );
}

// ---------- Window with scrolled surround and red shutters ----------

const CREST = volute([42, 44], [40, 20], [64, 24], 9, 180, 1);
const SIDE = volute([38, 52], [20, 84], [26, 112], 7, 0, 1);
const APRON = volute([42, 148], [46, 168], [64, 160], 6, 180, -1);

/** A white-washed window niche with open red shutters inside a baroque scroll surround, a bird on the crest. */
export function BaroqueWindow({ size = 120, className, bird = true }: { size?: number; className?: string; bird?: boolean }) {
  const half = (
    <>
      <Hollow d={CREST} />
      <Hollow d={SIDE} w={3.6} />
      <Hollow d={APRON} w={3.4} />
      <path transform="translate(34 70) rotate(120)" d={leaf(16)} className="sg-o-lime" strokeWidth={1.2} />
      <path transform="translate(30 96) rotate(200)" d={leaf(14)} className="sg-o-lime" strokeWidth={1.2} />
      <circle cx={64} cy={24} r={3.2} className="sg-o-ochre" stroke="none" />
    </>
  );
  return (
    <svg viewBox="0 0 160 176" width={size} height={size * 1.1} className={`sg-ornament ${className ?? ''}`} aria-hidden
      fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round">
      {half}
      <g transform={mirror(160)}>{half}</g>
      <path d="M80 2C87 10 87 18 80 24C73 18 73 10 80 2Z" className="sg-o-ochre" />
      <path d="M80 24V40M76 32H84" />
      <path d="M80 174L73 165A4.5 4.5 0 0 1 80 160A4.5 4.5 0 0 1 87 165Z" className="sg-o-lime" />
      <rect x={40} y={46} width={80} height={96} className="sg-o-lime" />
      <path d="M40 46L58 62M120 46L102 62M40 142L58 124M120 142L102 124" strokeWidth={1} />
      <rect x={58} y={62} width={44} height={62} className="sg-o-larch" />
      <rect x={62} y={66} width={36} height={54} className="sg-o-glass" stroke="none" />
      <path d="M80 66V120M62 93H98" className="sg-s-larch" strokeWidth={3} />
      <path d="M40 48L56 62V124L40 140Z" className="sg-o-shutter" />
      <path d="M120 48L104 62V124L120 140Z" className="sg-o-shutter" />
      <path d="M45 60V129M51 64V125M115 60V129M109 64V125" className="sg-s-shutter" strokeWidth={1} />
      <rect x={34} y={142} width={92} height={6} className="sg-o-lime" />
      {bird && <g transform="translate(104 6) scale(0.55)"><BirdGlyph /></g>}
    </svg>
  );
}

// ---------- Flower vase ----------

const TULIP = 'M-7 0C-8 -10 -4 -14 0 -10C4 -14 8 -10 7 0C4 6 -4 6 -7 0Z';
const VASE_HANDLE = volute([-18, 28], [-32, 26], [-28, 40], 4.5, 0, 1);

/** Vase of tulips from an inscription panel. `polychrome` paints terracotta tulips and teal leaves. */
export function FlowerVase({ polychrome, ...props }: OrnamentProps & { polychrome?: boolean }) {
  const tulip = polychrome ? 'sg-o-terra' : 'sg-o-lime';
  const green = polychrome ? 'sg-o-teal' : 'sg-o-lime';
  const side = (
    <>
      <path d="M0 16C-6 -4 -22 -10 -28 -28M0 16C-10 8 -30 6 -38 -6" />
      <path transform="translate(-28 -28) rotate(-25) translate(0 -4)" d={TULIP} className={tulip} />
      <path transform="translate(-38 -6) rotate(-60) translate(0 -4)" d={TULIP} className={tulip} />
      <path transform="translate(-12 -4) rotate(-165)" d={leaf(16)} className={green} strokeWidth={1.1} />
      <path transform="translate(-6 6) rotate(150)" d={leaf(13)} className={green} strokeWidth={1.1} />
      <Hollow d={VASE_HANDLE} w={3.2} />
    </>
  );
  return (
    <Svg viewBox="-56 -60 112 124" {...props}>
      {side}
      <g transform="scale(-1 1)">{side}</g>
      <path d="M0 16V-40" />
      <path transform="translate(0 -40) translate(0 -4)" d={TULIP} className={tulip} />
      <path transform="translate(0 -14) rotate(-130)" d={leaf(15)} className={green} strokeWidth={1.1} />
      <path transform="translate(0 -22) rotate(-50)" d={leaf(15)} className={green} strokeWidth={1.1} />
      <path d="M-14 22C-26 24 -28 46 -12 54H12C28 46 26 24 14 22Z" className="sg-o-lime" />
      <path d="M-10 22L-12 16H12L10 22Z" className="sg-o-lime" />
      <path d="M-8 54L-11 60H11L8 54" className="sg-o-lime" />
      <path d="M-21 34H21M-20 40H20" className={polychrome ? 'sg-s-ochre' : undefined} strokeWidth={1.2} />
    </Svg>
  );
}

// ---------- SATOR square ----------

const SATOR = ['SATOR', 'AREPO', 'TENET', 'OPERA', 'ROTAS'];
const VINE: [readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number]] =
  [[0, 100], [-96, 98], [-118, 0], [-78, -92]];
const VINE_CURL = volute([-78, -92], [-70, -104], [-58, -96], 6, 180, 1);

/**
 * The SATOR square (a Latin palindrome that reads the same in every direction) inside an interlace of loops,
 * flanked by vines, as painted in gables in terracotta and blue-green.
 */
export function SatorKnot({ size = 240, className, title }: OrnamentProps) {
  const vineLeaves = range(9).map((i) => {
    const b = bezierAt(...VINE, 0.12 + i * 0.1);
    const out = i % 2 ? 55 : -55;
    const len = i > 6 ? 16 : 22;
    return (
      <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${b.deg + out})`}>
        <path d={leaf(len)} className="sg-o-lime sg-s-terra" strokeWidth={1.4} />
        <path d={`M2 0H${len - 4}`} className="sg-s-teal" strokeWidth={1} />
      </g>
    );
  });
  const vine = (
    <>
      <path d={`M${VINE[0].join(' ')}C${VINE.slice(1).map((p) => p.join(' ')).join(' ')}`} className="sg-s-teal" strokeWidth={2} />
      <path d={VINE_CURL} className="sg-s-teal" strokeWidth={2} />
      {vineLeaves}
    </>
  );
  return (
    // Height follows the drawing (wider than tall), so no empty band above or below it.
    <Svg size={size} height={Math.round((size * 214) / 280)} viewBox="-140 -106 280 214" className={className} title={title}>
      {vine}
      <g transform="scale(-1 1)">{vine}</g>
      {[[0, -62], [62, 0], [0, 62], [-62, 0]].map(([x, y], i) => <Fragment key={i}><Hollow d={`M${x - 20} ${y}a20 20 0 1 0 40 0a20 20 0 1 0 -40 0`} w={5} tone="terra" /></Fragment>)}
      {[[-46, -46], [46, -46], [46, 46], [-46, 46]].map(([x, y], i) => <Fragment key={i}><Hollow d={`M${x - 13} ${y}a13 13 0 1 0 26 0a13 13 0 1 0 -26 0`} w={4.4} tone="teal" /></Fragment>)}
      <Hollow d="M0 -66L66 0L0 66L-66 0Z" w={5} tone="teal" />
      <rect x={-42} y={-42} width={84} height={84} className="sg-o-lime sg-s-terra" strokeWidth={5} />
      <rect x={-42} y={-42} width={84} height={84} className="sg-s-lime" strokeWidth={2.4} />
      <circle cx={0} cy={-62} r={4} className="sg-o-terra" stroke="none" />
      {SATOR.map((word, r) => [...word].map((ch, c) => (
        <text key={`${r}${c}`} x={-30 + c * 15} y={-30 + r * 15 + 4.5} className="sg-sator-text" textAnchor="middle" fill="currentColor" stroke="none">{ch}</text>
      )))}
    </Svg>
  );
}
