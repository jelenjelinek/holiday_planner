/** Where `now` sits between the registration dates, as a percentage (0 before opening, 100 after closing). */
export function timelinePos(opens: string, closes: string, now = new Date()): number {
  const a = new Date(opens).getTime();
  const b = new Date(closes).getTime();
  if (!(b > a)) return now.getTime() >= b ? 100 : 0;
  return Math.round(Math.min(100, Math.max(0, ((now.getTime() - a) / (b - a)) * 100)));
}

export const DAY_MS = 86_400_000;

/**
 * The days the registration slider spans: from a week before the earlier of today and the opening date to the later
 * of two weeks after closing and the trip's first day (all as ms).
 */
export function sliderSpan(opens: number, closes: number, tripStart: number, now = Date.now()) {
  return { min: Math.min(now, opens) - 7 * DAY_MS, max: Math.max(closes + 14 * DAY_MS, tripStart) };
}

/**
 * Dragging one handle to a day (a whole number of days from `min`): the date moves by whole days and keeps its time
 * of day, and opening stays at least a day before closing (the dragged handle stops there).
 */
export function dragTo(which: 'opens' | 'closes', day: number, dates: { opens: number; closes: number }, min: number) {
  const now = which === 'opens' ? dates.opens : dates.closes;
  const moved = now + (day - Math.round((now - min) / DAY_MS)) * DAY_MS;
  return which === 'opens'
    ? { ...dates, opens: Math.min(moved, dates.closes - DAY_MS) }
    : { ...dates, closes: Math.max(moved, dates.opens + DAY_MS) };
}
