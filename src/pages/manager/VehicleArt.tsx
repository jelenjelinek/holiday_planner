// Small line drawings of the vehicles seen from above, front at the top, for the parking lot (after the
// organisers' sketches): a passenger van (2 + 3 + 3), a cargo van (2 + 3 and a large cargo area) and a car
// (2 + 2). Drawn at fixed pixel sizes so nothing stretches; the seats are laid over them as HTML at the positions
// below. Colours come from the theme (.vehicle-art in main.scss).

export type VehicleKind = 'car' | 'van' | 'cargo';

/** Seat size and spacing shared by vans and cars (px). */
export const SEAT = { w: 40, h: 40, gap: 5 };

/**
 * Seat rows, front to back, each listed left to right; the driver (seat 0) sits front left (left-hand drive).
 * Front row: always two seats. Behind: vans (passenger and cargo) have rows of three, a car (at most 1+3) one back
 * row of two.
 */
export function seatRows(kind: VehicleKind, seats: number): number[][] {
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
/** Where the last seat row of a van (passenger or cargo) ends, from the top of the drawing. */
const vanSeatsEnd = (rows: number) => VAN.cabin.top + VAN.rearTop + (Math.max(rows, 2) - 1) * (SEAT.h + SEAT.gap) - SEAT.gap;

/** Wheels, mirrors, bonnet and windscreen: the front of both vans. */
function VanFront({ h }: { h: number }) {
  return (
    <>
      {/* Wheels: round-ended, sticking out a little at both sides. */}
      <rect className="tyre" x="0" y="64" width="14" height="38" rx="7" />
      <rect className="tyre" x="156" y="64" width="14" height="38" rx="7" />
      <rect className="tyre" x="0" y={h - 72} width="14" height="38" rx="7" />
      <rect className="tyre" x="156" y={h - 72} width="14" height="38" rx="7" />
      <path className="mirror" d="M9 40 L-3 36 Q-6 41 -2 46 L9 48 Z M161 40 L173 36 Q176 41 172 46 L161 48 Z" />
      <path className="body" d={`M32 4 Q85 -1 138 4 Q160 7 162 30 L162 ${h - 12} Q162 ${h - 2} 150 ${h - 2} L20 ${h - 2} Q8 ${h - 2} 8 ${h - 12} L8 30 Q10 7 32 4 Z`} />
      <path className="line" d="M26 11 Q85 5 144 11 M40 18 L44 34 M130 18 L126 34" />
      <path className="glass" d="M18 38 Q85 26 152 38 L146 60 Q85 53 24 60 Z" />
      {/* B-pillar behind the cab. */}
      <path className="line" d="M12 116 L158 116" />
    </>
  );
}

/** Passenger van: front row in the cab, rows of three behind a sliding door (right side), luggage strip, rear doors. */
export function VanBody({ h }: { h: number }) {
  return (
    <svg className="vehicle-art" width={VAN.w} height={h} viewBox={`0 0 ${VAN.w} ${h}`} aria-hidden="true">
      <VanFront h={h} />
      <path className="line" d={`M14 122 L14 ${h - 18} M156 122 L156 ${h - 18}`} />
      {/* Sliding door rail. */}
      <path className="line" d="M160 124 L160 196" />
      <path className="line" d={`M12 ${h - 14} L158 ${h - 14} M85 ${h - 14} L85 ${h - 2}`} />
    </svg>
  );
}

/**
 * Cargo van: the same cab and width as the passenger van, one row of three behind it, then a bulkhead and a long
 * cargo area with tie-down rails and split rear doors. Lay the seats over it like a van's; the cargo area is the
 * van's "luggage" box stretched to the rest of the cabin (see CARGO.area).
 */
export const CARGO = { w: VAN.w, cabin: VAN.cabin, rearTop: VAN.rearTop, length: 150 };
/** Height of a cargo van drawing with this many seat rows (front row included; normally 2). */
export const cargoHeight = (rows: number) => vanSeatsEnd(rows) + 8 + CARGO.length + 18;
/** The cargo area (px from the drawing's top left) for a cargo van with this many seat rows. */
export const cargoArea = (rows: number) => {
  const top = vanSeatsEnd(rows) + 8;
  return { left: CARGO.cabin.left, top, width: CARGO.cabin.width, height: cargoHeight(rows) - 18 - top };
};

export function CargoBody({ h, rows = 2 }: { h: number; rows?: number }) {
  const bulkhead = vanSeatsEnd(rows) + 4;
  return (
    <svg className="vehicle-art" width={CARGO.w} height={h} viewBox={`0 0 ${CARGO.w} ${h}`} aria-hidden="true">
      <VanFront h={h} />
      <path className="line" d={`M14 122 L14 ${bulkhead} M156 122 L156 ${bulkhead}`} />
      <path className="line" d="M160 124 L160 166" />
      {/* Bulkhead between the seats and the cargo area. */}
      <path className="bulkhead" d={`M10 ${bulkhead} L160 ${bulkhead}`} />
      {/* Cargo floor: tie-down rails along both walls, rings in between. */}
      <path className="rail" d={`M15 ${bulkhead + 10} L15 ${h - 20} M155 ${bulkhead + 10} L155 ${h - 20}`} />
      {Array.from({ length: 4 }, (_, i) => bulkhead + 26 + i * ((h - bulkhead - 60) / 3)).map((y) => (
        <g key={y}><circle className="ring" cx="15" cy={y} r="2.5" /><circle className="ring" cx="155" cy={y} r="2.5" /></g>
      ))}
      {/* Split rear doors with hinges. */}
      <path className="line" d={`M12 ${h - 14} L158 ${h - 14} M85 ${h - 14} L85 ${h - 2}`} />
      <path className="bulkhead" d={`M20 ${h - 1} L32 ${h - 1} M138 ${h - 1} L150 ${h - 1}`} />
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
      <path className="mirror" d="M14 70 L3 66 Q0 70 3 75 L14 77 Z M126 70 L137 66 Q140 70 137 75 L126 77 Z" />
      <path className="body" d={`M40 5 C54 1 86 1 100 5 C118 11 127 28 129 52 L130 ${h - 36} C130 ${h - 12} 118 ${h - 3} 98 ${h - 2} L42 ${h - 2} C22 ${h - 3} 10 ${h - 12} 10 ${h - 36} L11 52 C13 28 22 11 40 5 Z`} />
      <path className="line" d="M30 15 Q70 8 110 15 M46 20 L50 50 M94 20 L90 50" />
      <path className="glass" d="M20 56 Q70 44 120 56 L114 78 Q70 72 26 78 Z" />
      <path className="line" d={`M16 84 L16 ${rw - 4} M124 84 L124 ${rw - 4}`} />
      <path className="glass" d={`M28 ${rw} Q70 ${rw + 6} 112 ${rw} L116 ${rw + 15} Q70 ${rw + 21} 24 ${rw + 15} Z`} />
      <path className="line" d={`M22 ${rw + 30} Q70 ${rw + 37} 118 ${rw + 30}`} />
    </svg>
  );
}

/**
 * Everything the parking lot needs to draw one vehicle: its seat rows, outer size and the box the seats go in.
 * Passenger vans share one height (`vanRows`: the most seat rows of any van on the plan) so the bays line up.
 * For vans and cargo vans the cabin box runs to the back; its last child (the luggage or cargo label) fills
 * what the seats leave.
 */
export function vehicleLayout(kind: VehicleKind, seats: number, vanRows = 2) {
  const rows = seatRows(kind, seats);
  if (kind === 'car') {
    const width = 2 * SEAT.w + SEAT.gap;
    return { rows, width: CAR.w, height: carHeight(rows.length), cabin: { left: (CAR.w - width) / 2, top: CAR.cabin.top, width } };
  }
  const height = kind === 'cargo' ? cargoHeight(rows.length) : vanHeight(vanRows);
  return { rows, width: VAN.w, height, cabin: { ...VAN.cabin, height: height - VAN.cabin.top - 18 } };
}

/** The body drawing for a vehicle of this kind (sizes from vehicleLayout). */
export function VehicleBody({ kind, rows, h }: { kind: VehicleKind; rows: number; h: number }) {
  if (kind === 'car') return <CarBody rows={rows} />;
  if (kind === 'cargo') return <CargoBody h={h} rows={rows} />;
  return <VanBody h={h} />;
}
