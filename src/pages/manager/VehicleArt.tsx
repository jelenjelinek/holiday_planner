// Line drawings of a car and a van seen from above, front at the top (after the organisers' sketches). The seats are
// laid over the cabin as HTML (see Seating.tsx); these only draw the body. Colours come from the theme (.vehicle-art).

/**
 * Seat rows, front to back, each listed left to right. Left-hand drive: the driver (seat 0) sits front left.
 * - Car: two front seats, then the back bench (up to three).
 * - Van: up to 1+5 has a front bench (driver + 2) and one row behind, which leaves a big luggage space; larger vans
 *   have two front seats side by side, then rows of three (9 and more: a front bench again).
 */
export function seatRows(kind: 'car' | 'van', seats: number): number[][] {
  const front = kind === 'car' ? 2 : seats <= 6 || seats >= 9 ? 3 : 2;
  const rows: number[][] = [Array.from({ length: Math.min(front, seats) }, (_, i) => i)];
  for (let i = front; i < seats; i += 3) rows.push(Array.from({ length: Math.min(3, seats - i) }, (_, k) => i + k));
  return rows;
}

/** Car body (viewBox 200 × 360): rounded bonnet, windscreen, mirrors, roof with side windows, rear window, boot. */
export function CarBody() {
  return (
    <svg className="vehicle-art" viewBox="0 0 200 360" aria-hidden="true" preserveAspectRatio="none">
      <rect className="tyre" x="18" y="62" width="10" height="44" rx="4" />
      <rect className="tyre" x="172" y="62" width="10" height="44" rx="4" />
      <rect className="tyre" x="18" y="262" width="10" height="44" rx="4" />
      <rect className="tyre" x="172" y="262" width="10" height="44" rx="4" />
      <path className="body" d="M62 10 C82 3 118 3 138 10 C158 16 168 36 170 70 L172 300 C172 334 158 352 136 355 L64 355 C42 352 28 334 28 300 L30 70 C32 36 42 16 62 10 Z" />
      <path className="line" d="M66 18 Q100 11 134 18" />
      <path className="line" d="M78 26 L84 98 M122 26 L116 98" />
      <path className="mirror" d="M31 116 L12 110 Q8 118 12 126 L31 128 Z M169 116 L188 110 Q192 118 188 126 L169 128 Z" />
      <path className="glass" d="M46 104 Q100 88 154 104 L146 138 Q100 128 54 138 Z" />
      <path className="line" d="M40 142 L40 288 M160 142 L160 288" />
      <rect className="roof" x="48" y="140" width="104" height="150" rx="12" />
      <path className="glass" d="M56 292 Q100 300 144 292 L150 316 Q100 324 50 316 Z" />
      <path className="line" d="M46 330 Q100 338 154 330" />
    </svg>
  );
}

/** Van body (viewBox 200 × 380): short blunt nose, big windscreen, mirrors, long box with side windows, rear doors. */
export function VanBody() {
  return (
    <svg className="vehicle-art" viewBox="0 0 200 380" aria-hidden="true" preserveAspectRatio="none">
      <rect className="tyre" x="12" y="50" width="10" height="44" rx="4" />
      <rect className="tyre" x="178" y="50" width="10" height="44" rx="4" />
      <rect className="tyre" x="12" y="290" width="10" height="44" rx="4" />
      <rect className="tyre" x="178" y="290" width="10" height="44" rx="4" />
      <path className="body" d="M44 6 Q100 -2 156 6 Q178 10 180 34 L182 362 Q182 375 168 376 L32 376 Q18 375 18 362 L20 34 Q22 10 44 6 Z" />
      <path className="line" d="M38 13 Q100 6 162 13" />
      <path className="mirror" d="M21 50 L4 46 Q0 54 4 62 L21 64 Z M179 50 L196 46 Q200 54 196 62 L179 64 Z" />
      <path className="glass" d="M30 38 Q100 24 170 38 L164 64 Q100 54 36 64 Z" />
      <path className="line" d="M26 72 L26 356 M174 72 L174 356" />
      <path className="line" d="M30 358 L170 358 M100 358 L100 376" />
    </svg>
  );
}
