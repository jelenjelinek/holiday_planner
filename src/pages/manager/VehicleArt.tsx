// Line drawings of the vehicles seen from above, front at the top, for the parking lot: a Mercedes Vito passenger
// van (2 + 3 + 3), a Vito crew-cab cargo van (2 + 3 and a cargo area) and a Škoda Octavia (2 + 2). Drawn as cutaways
// like a seating plan: body shell, windscreen, mirrors and lights, the cabin floor open so the seats (HTML, at the
// positions below) sit inside. Proportions follow the real cars (Vito about 5.1 × 1.93 m, Octavia 4.7 × 1.83 m),
// shortened where the seat grid is denser than real seats. Fixed pixel sizes so nothing stretches; colours come
// from the theme (.vehicle-art in main.scss).
import type { ReactNode } from 'react';

export type VehicleKind = 'car' | 'van' | 'cargo';

/** Seat size and spacing shared by vans and cars (px). */
export const SEAT = { w: 40, h: 40, gap: 5 };

/**
 * Seat rows, front to back, each listed left to right; the driver (seat 0) sits front left (left-hand drive).
 * Front row: always two seats. Behind: vans (passenger and cargo) have rows of three, a car (at most 1+3) one back
 * row of two. A car's rows start on the left (main.scss), so in a 3-seat car seat 2 sits behind the driver.
 */
export function seatRows(kind: VehicleKind, seats: number): number[][] {
  const per = kind === 'car' ? 2 : 3;
  const front = 2;
  const rows: number[][] = [Array.from({ length: Math.min(front, seats) }, (_, i) => i)];
  for (let i = front; i < seats; i += per) rows.push(Array.from({ length: Math.min(per, seats - i) }, (_, k) => i + k));
  return rows;
}

/** Mirror a left-hand detail onto the right side of a drawing `w` wide. */
function Both({ w, children }: { w: number; children: ReactNode }) {
  return <>{children}<g transform={`translate(${w} 0) scale(-1 1)`}>{children}</g></>;
}

/**
 * Van (Vito): all passenger vans on the plan have the same length, enough for the van with the most seat rows.
 * Front row behind the dashboard, rear rows behind the B-pillar, a luggage area, the tailgate. The seats' cabin box
 * ends 18px before the back of the drawing.
 */
export const VAN = { w: 170, cabin: { left: 20, top: 104, width: 130 }, rearTop: 72, luggage: 62 };
/** Height of a van drawing with this many seat rows (front row included). */
export const vanHeight = (rows: number) => VAN.cabin.top + VAN.rearTop + (Math.max(rows, 2) - 1) * (SEAT.h + SEAT.gap) + VAN.luggage + 18;
/** Where the last seat row of a van (passenger or cargo) ends, from the top of the drawing. */
/** The partition behind the front row of both vans, on the line of the front door seams. */
const VAN_PARTITION = 152;
const vanSeatsEnd = (rows: number) => VAN.cabin.top + VAN.rearTop + (Math.max(rows, 2) - 1) * (SEAT.h + SEAT.gap) - SEAT.gap;

/** Vito shell: short sloping bonnet, big curved windscreen, mirrors on the A-pillars, flat flanks, square back. */
function VitoShell({ h, children }: { h: number; children?: ReactNode }) {
  const w = VAN.w;
  const outline = `M85 2C118 2 138 3 148 9C155 13 157 22 157.5 34L158.5 50C159.6 62 159.6 86 158.5 98L158 ${h - 110}`
    + `C159.6 ${h - 98} 159.6 ${h - 70} 158.5 ${h - 58}L158 ${h - 14}C158 ${h - 6} 154 ${h - 2} 146 ${h - 2}L24 ${h - 2}`
    + `C16 ${h - 2} 12 ${h - 6} 12 ${h - 14}L11.5 ${h - 58}C10.4 ${h - 70} 10.4 ${h - 98} 12 ${h - 110}L11.5 98`
    + 'C10.4 86 10.4 62 11.5 50L12.5 34C13 22 15 13 22 9C32 3 52 2 85 2Z';
  return (
    <svg className="vehicle-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {/* Door mirrors: small, swept back, in body colour. */}
      <Both w={w}><path className="mirror" d="M12 60.5C8 60 4.6 61.6 3.6 65L3.2 69C4.6 71 8 71.4 12 70.8Z" /><path className="line" d="M5.6 65.2L5.4 68.8" /></Both>
      <path className="body" d={outline} />
      {/* Open cabin floor, from the dashboard to the tailgate. */}
      <path className="interior" d={`M19 99C50 95 120 95 151 99L151.5 ${h - 15}H18.5Z`} />
      <path className="dash" d="M19 99C50 95 120 95 151 99L151 105C120 101 50 101 19 105Z" />
      {/* Partition behind the driver and front passenger. */}
      <path className="partition" d={`M19 ${VAN_PARTITION}H151`} />
      <path className="trim" d={`M19 ${VAN_PARTITION - 3}V${VAN_PARTITION + 3}M151 ${VAN_PARTITION - 3}V${VAN_PARTITION + 3}`} />
      {/* Nose: bumper, headlights, bonnet creases, windscreen. */}
      <path className="line" d="M26 13C52 8.5 118 8.5 144 13" />
      <Both w={w}>
        <path className="lamp" d="M14.5 29C16.5 19 24.5 12 37 9.6L50 9.2C49 13 47.6 16.4 45.6 19.2C34 19.6 23.5 23 14.5 29Z" />
        <path className="line" d="M46 20C51 34 54 44 55 55" />
        {/* Shoulder line along the flank. */}
        <path className="line" d={`M15.5 104V${h - 20}`} />
      </Both>
      <path className="line" d="M53 11C70 9.2 100 9.2 117 11L115.5 17C100 15.6 70 15.6 54.5 17Z" />
      <path className="glass" d="M19 57C50 50 120 50 151 57L146 95C113 90.5 57 90.5 24 95Z" />
      <path className="line" d="M58 93.5L64 70M112 93.5L106 70" />
      {/* Door seams on both flanks behind the front seats. */}
      <path className="trim" d={`M11 ${VAN_PARTITION}H19M151 ${VAN_PARTITION}H159`} />
      {children}
      {/* Back: tail lights on the corners and the bumper. */}
      <Both w={w}><path className="tail" d={`M12.2 ${h - 46}H17L17.6 ${h - 17}L12.4 ${h - 14}Z`} /></Both>
      <path className="line" d={`M20 ${h - 6}H150`} />
    </svg>
  );
}

/** Passenger van (Vito Tourer): rows of three behind a sliding door on the right, luggage area, glazed tailgate. */
export function VanBody({ h }: { h: number }) {
  return (
    <VitoShell h={h}>
      <path className="rail" d="M160.5 160V232" />
      <path className="trim" d="M151 234H159" />
      <path className="glass" d={`M22 ${h - 14}H148L146 ${h - 8}H24Z`} />
    </VitoShell>
  );
}

/**
 * Cargo van (Vito Mixto): the same cab, width and length as the passenger van (2 + 3 + 3), one row of three behind
 * the cab, then a bulkhead and the cargo area with tie-down rails and split rear doors. Lay the seats over it like a van's; the cargo area
 * is the van's "luggage" box stretched to the rest of the cabin (see cargoArea).
 */
export const CARGO = { w: VAN.w, cabin: VAN.cabin, rearTop: VAN.rearTop, length: 104 };
/** Height of a cargo van drawing with this many seat rows (front row included; normally 2): as long as an 8-seat van. */
export const cargoHeight = (rows: number) => vanSeatsEnd(rows) + 8 + CARGO.length + 18;
/** The cargo area (px from the drawing's top left) for a cargo van with this many seat rows. */
export const cargoArea = (rows: number) => {
  const top = vanSeatsEnd(rows) + 8;
  return { left: CARGO.cabin.left, top, width: CARGO.cabin.width, height: cargoHeight(rows) - 18 - top };
};

export function CargoBody({ h, rows = 2 }: { h: number; rows?: number }) {
  const bulkhead = vanSeatsEnd(rows) + 4;
  const rings = Array.from({ length: 4 }, (_, i) => bulkhead + 22 + i * ((h - bulkhead - 50) / 3));
  return (
    <VitoShell h={h}>
      <path className="rail" d="M160.5 160V214" />
      <path className="trim" d="M151 216H159" />
      {/* Bulkhead between the seats and the cargo area; cargo floor with tie-down rails and rings. */}
      <path className="bulkhead" d={`M19 ${bulkhead}H151`} />
      <path className="cargo-floor" d={`M24 ${bulkhead + 6}H146V${h - 20}H24Z`} />
      <Both w={VAN.w}>
        <path className="tie-rail" d={`M24 ${bulkhead + 10}V${h - 24}`} />
        {rings.map((y) => <circle key={y} className="ring" cx="24" cy={y} r="2.4" />)}
      </Both>
      {/* Split rear doors with hinges. */}
      <path className="trim" d={`M85 ${h - 15}V${h - 2}`} />
      <Both w={VAN.w}><path className="hinge" d={`M18 ${h - 12}V${h - 7}M18 ${h - 30}V${h - 25}`} /></Both>
    </VitoShell>
  );
}

/** Car (Octavia liftback): width fixed, length grows with its rows of seats; rear window, boot and bumper behind. */
export const CAR = { w: 140, cabin: { top: 100 } };
/** Behind the last seat row: rear window, boot lid and bumper. */
const CAR_TAIL = 92;
export const carHeight = (rows: number) => CAR.cabin.top + rows * (SEAT.h + SEAT.gap) - SEAT.gap + CAR_TAIL;

export function CarBody({ rows }: { rows: number }) {
  const h = carHeight(rows), w = CAR.w;
  const outline = 'M70 2C96 2 112 5 120 14C126 22 127 34 127.5 46C128.6 58 129 78 128 92'
    + `C127 110 126.5 ${h - 150} 127 ${h - 104}C128 ${h - 88} 129 ${h - 64} 127.5 ${h - 46}`
    + `C126.5 ${h - 30} 124 ${h - 14} 116 ${h - 7}C108 ${h - 2} 92 ${h - 1} 70 ${h - 1}`
    + `C48 ${h - 1} 32 ${h - 2} 24 ${h - 7}C16 ${h - 14} 13.5 ${h - 30} 12.5 ${h - 46}`
    + `C11 ${h - 64} 12 ${h - 88} 13 ${h - 104}C13.5 ${h - 150} 13 110 12 92`
    + 'C11 78 11.4 58 12.5 46C13 34 14 22 20 14C28 5 44 2 70 2Z';
  return (
    <svg className="vehicle-art" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <Both w={w}><path className="mirror" d="M14 67.5C10 67 6.8 68.6 5.8 71.8L5.5 75.4C6.8 77.4 10 77.8 14 77.2Z" /><path className="line" d="M7.8 72L7.6 75.2" /></Both>
      <path className="body" d={outline} />
      <path className="interior" d={`M24 100C48 96 92 96 116 100L118 ${h - 91}C92 ${h - 95} 48 ${h - 95} 22 ${h - 91}Z`} />
      <path className="dash" d="M24 100C48 96 92 96 116 100L116 105C92 101 48 101 24 105Z" />
      {/* Long bonnet with two creases, slim headlights, raked windscreen. */}
      <path className="line" d="M40 6.5C55 4.5 85 4.5 100 6.5" />
      <Both w={w}>
        <path className="lamp" d="M19.5 18C27 10.5 39 7.5 50 8L47.5 15.5C37.5 16.5 28 20.5 18 27Z" />
        <path className="line" d="M46 17C48.5 34 50 47 50.5 59" />
        <path className="line" d={`M16.5 102C16 130 16 ${h - 150} 17 ${h - 112}`} />
      </Both>
      <path className="line" d="M55 9.5C64 8.6 76 8.6 85 9.5L84 13.5C76 12.8 64 12.8 56 13.5Z" />
      <path className="glass" d="M18.5 61C44 53.5 96 53.5 121.5 61L115 97.5C92 93 48 93 25 97.5Z" />
      <path className="trim" d="M12 143H20M120 143H128" />
      <path className="trim" d={`M12.8 ${h - 90}H22M117.2 ${h - 90}H127.2`} />
      {/* Liftback: rear window, short boot lid with a spoiler lip, wrap-round tail lights, bumper. */}
      <path className="glass" d={`M23.5 ${h - 86}C48 ${h - 90} 92 ${h - 90} 116.5 ${h - 86}L112 ${h - 56}C92 ${h - 52.5} 48 ${h - 52.5} 28 ${h - 56}Z`} />
      <path className="line" d={`M27.5 ${h - 51}C48 ${h - 47.5} 92 ${h - 47.5} 112.5 ${h - 51}`} />
      <path className="line" d={`M28 ${h - 18}C48 ${h - 14.5} 92 ${h - 14.5} 112 ${h - 18}`} />
      <Both w={w}><path className="tail" d={`M14.6 ${h - 36}C16 ${h - 27} 20 ${h - 18} 29 ${h - 12}L31.5 ${h - 17}C24.5 ${h - 22} 21 ${h - 29} 19 ${h - 38}Z`} /></Both>
      <path className="line" d={`M32 ${h - 6}C50 ${h - 3.5} 90 ${h - 3.5} 108 ${h - 6}`} />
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
  // Every Vito on the plan has the same length; a cargo van's cargo area takes up what its seats leave.
  const height = kind === 'cargo' ? Math.max(cargoHeight(rows.length), vanHeight(vanRows)) : vanHeight(vanRows);
  return { rows, width: VAN.w, height, cabin: { ...VAN.cabin, height: height - VAN.cabin.top - 18 } };
}

/** The body drawing for a vehicle of this kind (sizes from vehicleLayout). */
export function VehicleBody({ kind, rows, h }: { kind: VehicleKind; rows: number; h: number }) {
  if (kind === 'car') return <CarBody rows={rows} />;
  if (kind === 'cargo') return <CargoBody h={h} rows={rows} />;
  return <VanBody h={h} />;
}
