// Small drawing helpers shared by the sgraffito ornaments.

type Pt = readonly [number, number];

/** Round to two decimals to keep path strings short. */
export const f = (n: number) => Math.round(n * 100) / 100;

export const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Point on a circle; 0° points up, angles grow clockwise. */
export const polar = (r: number, deg: number): Pt => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [f(r * Math.cos(a)), f(r * Math.sin(a))];
};

/**
 * Baroque C-scroll (volute): a curve from `s` bending through `q` into a spiral around `c`.
 * The spiral starts at `startDeg` (screen angle: 0° = right, 90° = down) and turns clockwise for dir 1.
 */
export function volute(s: Pt, q: Pt, c: Pt, r: number, startDeg: number, dir: 1 | -1, turns = 1.15): string {
  const steps = Math.round(36 * turns);
  const pts = range(steps + 1).map((i) => {
    const t = i / steps;
    const a = (startDeg * Math.PI) / 180 + dir * t * turns * 2 * Math.PI;
    const rr = r * (1 - 0.78 * t);
    return `${f(c[0] + rr * Math.cos(a))} ${f(c[1] + rr * Math.sin(a))}`;
  });
  return `M${s[0]} ${s[1]}Q${q[0]} ${q[1]} ${pts[0]}L${pts.slice(1).join('L')}`;
}

/** Point and tangent angle (degrees) on a cubic Bézier at t. */
export function bezierAt(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): { x: number; y: number; deg: number } {
  const u = 1 - t;
  const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
  const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
  const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
  const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
  return { x: f(x), y: f(y), deg: f((Math.atan2(dy, dx) * 180) / Math.PI) };
}

/** A pointed leaf lying along +x from the origin, `len` long. */
export const leaf = (len: number, w = len * 0.32) => `M0 0C${f(len * 0.3)} -${f(w)} ${f(len * 0.75)} -${f(w * 0.8)} ${len} 0C${f(len * 0.75)} ${f(w * 0.8)} ${f(len * 0.3)} ${f(w)} 0 0Z`;
