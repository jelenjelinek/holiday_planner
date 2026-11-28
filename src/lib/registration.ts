/** Where `now` sits between the registration dates, as a percentage (0 before opening, 100 after closing). */
export function timelinePos(opens: string, closes: string, now = new Date()): number {
  const a = new Date(opens).getTime();
  const b = new Date(closes).getTime();
  if (!(b > a)) return now.getTime() >= b ? 100 : 0;
  return Math.round(Math.min(100, Math.max(0, ((now.getTime() - a) / (b - a)) * 100)));
}

export const DAY_MS = 86_400_000;

/** Local midnight of the day `ms` falls on. */
export const startOfDay = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
/** `ms` moved by whole calendar days, keeping its time of day (also across daylight-saving changes). */
export const addDays = (ms: number, n: number) => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };
/** Whole calendar days (local) from the day of `from` to the day of `ms`. */
export const calendarDay = (ms: number, from: number) => Math.round((startOfDay(ms) - startOfDay(from)) / DAY_MS);

/**
 * The days the registration slider spans, from midnight to midnight: from a week before the earlier of today and the
 * opening date to the later of two weeks after closing and the trip's first day (all as ms).
 */
export function sliderSpan(opens: number, closes: number, tripStart: number, now = Date.now()) {
  return { min: addDays(startOfDay(Math.min(now, opens)), -7), max: startOfDay(Math.max(addDays(closes, 14), tripStart)) };
}

/**
 * Where a date sits on the slider, in % of the bar: by its calendar day, the same for the handles and today's marker,
 * so a handle on today is centred exactly on the marker whatever the time of day (0% and 100% at the ends).
 */
export function dayPct(ms: number, span: { min: number; max: number }) {
  const days = calendarDay(span.max, span.min);
  return days > 0 ? Math.min(100, Math.max(0, (calendarDay(ms, span.min) / days) * 100)) : 0;
}

/**
 * Dragging one handle to a day (a whole number of days from `min`): the date moves by whole days and keeps its time
 * of day, and opening stays at least a day before closing (the dragged handle stops there).
 */
export function dragTo(which: 'opens' | 'closes', day: number, dates: { opens: number; closes: number }, min: number) {
  const now = which === 'opens' ? dates.opens : dates.closes;
  const moved = addDays(now, day - calendarDay(now, min));
  return which === 'opens'
    ? { ...dates, opens: Math.min(moved, dates.closes - DAY_MS) }
    : { ...dates, closes: Math.max(moved, dates.opens + DAY_MS) };
}
