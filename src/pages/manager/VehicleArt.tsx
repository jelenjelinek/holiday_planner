// Small line drawings of a van and a car seen from above, front at the top, for the parking lot (after the
// organisers' sketches). Drawn at fixed pixel sizes so nothing stretches; the seats are laid over them as HTML at
// the positions below. Colours come from the theme (.vehicle-art in main.scss).

/** Seat size and spacing shared by vans and cars (px). */
export const SEAT = { w: 40, h: 40, gap: 5 };

/**
 * Seat rows, front to back, each listed left to right; the driver (seat 0) sits front left (left-hand drive).
 * Front row: always two seats. Behind: a van has rows of three, a car (at most 1+3) one back row of two.
 */
export function seatRows(kind: 'car' | 'van', seats: number): number[][] {
  const per = kind === 'car' ? 2 : 3;
  const front = 2;
  const rows: number[][] = [Array.from({ length: Math.min(front, seats) }, (_, i) => i)];
  for (let i = front; i < seats; i += per) rows.push(Array.from({ length: Math.min(per, seats - i) }, (_, k) => i + k));
  return rows;
}

/**
 * Van: all vans on the plan have the same size, long enough for the van with the most seat rows. Front row in the
 * cab, rear rows behind the B-pillar, a thin luggage strip, rear doors.
 */
export const VAN = { w: 170, cabin: { left: 20, top: 66, width: 130 }, rearTop: 56, luggage: 34 };
/** Height of a van drawing with this many seat rows (front row included). */
export const vanHeight = (rows: number) => VAN.cabin.top + VAN.rearTop + (Math.max(rows, 2) - 1) * (SEAT.h + SEAT.gap) + VAN.luggage + 18;

export function VanBody({ h }: { h: number }) {
  return (
    <svg className="vehicle-art" width={VAN.w} height={h} viewBox={`0 0 ${VAN.w} ${h}`} aria-hidden="true">
      {/* Wheels: round-ended, sticking out a little at both sides. */}
      <rect className="tyre" x="0" y="64" width="14" height="38" rx="7" />
      <rect className="tyre" x="156" y="64" width="14" height="38" rx="7" />
      <rect className="tyre" x="0" y={h - 72} width="14" height="38" rx="7" />
      <rect className="tyre" x="156" y={h - 72} width="14" height="38" rx="7" />
      <path className="body" d={`M32 4 Q85 -1 138 4 Q160 7 162 30 L162 ${h - 12} Q162 ${h - 2} 150 ${h - 2} L20 ${h - 2} Q8 ${h - 2} 8 ${h - 12} L8 30 Q10 7 32 4 Z`} />
      <path className="line" d="M26 11 Q85 5 144 11 M40 18 L44 34 M130 18 L126 34" />
      <path className="glass" d="M18 38 Q85 26 152 38 L146 60 Q85 53 24 60 Z" />
      <path className="line" d="M12 116 L158 116" />
      <path className="line" d={`M14 122 L14 ${h - 18} M156 122 L156 ${h - 18}`} />
      <path className="line" d={`M12 ${h - 14} L158 ${h - 14} M85 ${h - 14} L85 ${h - 2}`} />
    </svg>
  );
}

/** Car: width fixed, length grows with its rows of seats; rear window and boot behind the last row. */
export const CAR = { w: 140, cabin: { top: 84 } };
export const carHeight = (rows: number) => CAR.cabin.top + rows * (SEAT.h + SEAT.gap) - SEAT.gap + 62;

export function CarBody({ rows }: { rows: number }) {
  const h = carHeight(rows);
  const rw = h - 58; // rear window, behind the last row
  return (
    <svg className="vehicle-art" width={CAR.w} height={h} viewBox={`0 0 ${CAR.w} ${h}`} aria-hidden="true">
      <rect className="tyre" x="3" y="30" width="13" height="34" rx="6.5" />
      <rect className="tyre" x="124" y="30" width="13" height="34" rx="6.5" />
      <rect className="tyre" x="3" y={h - 66} width="13" height="34" rx="6.5" />
      <rect className="tyre" x="124" y={h - 66} width="13" height="34" rx="6.5" />
      <path className="body" d={`M40 5 C54 1 86 1 100 5 C118 11 127 28 129 52 L130 ${h - 36} C130 ${h - 12} 118 ${h - 3} 98 ${h - 2} L42 ${h - 2} C22 ${h - 3} 10 ${h - 12} 10 ${h - 36} L11 52 C13 28 22 11 40 5 Z`} />
      <path className="line" d="M30 15 Q70 8 110 15 M46 20 L50 50 M94 20 L90 50" />
      <path className="glass" d="M20 56 Q70 44 120 56 L114 78 Q70 72 26 78 Z" />
      <path className="line" d={`M16 84 L16 ${rw - 4} M124 84 L124 ${rw - 4}`} />
      <path className="glass" d={`M28 ${rw} Q70 ${rw + 6} 112 ${rw} L116 ${rw + 15} Q70 ${rw + 21} 24 ${rw + 15} Z`} />
      <path className="line" d={`M22 ${rw + 30} Q70 ${rw + 37} 118 ${rw + 30}`} />
    </svg>
  );
}
