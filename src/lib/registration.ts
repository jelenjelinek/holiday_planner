/** Where `now` sits between the registration dates, as a percentage (0 before opening, 100 after closing). */
export function timelinePos(opens: string, closes: string, now = new Date()): number {
  const a = new Date(opens).getTime();
  const b = new Date(closes).getTime();
  if (!(b > a)) return now.getTime() >= b ? 100 : 0;
  return Math.round(Math.min(100, Math.max(0, ((now.getTime() - a) / (b - a)) * 100)));
}
