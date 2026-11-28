import { DIETS, withoutRestrictions } from '../../shared/constants';
import type { AttendeeRow } from '../../shared/types';

/** The Attendees table's columns, in order; every one can be sorted by. */
export const ATTENDEE_COLUMNS = ['name', 'status', 'registeredOn', 'days', 'from', 'travel', 'room', 'chef', 'kitchen', 'diet'] as const;
export type AttendeeColumn = (typeof ATTENDEE_COLUMNS)[number];
export type SortDir = 'asc' | 'desc';

const STATUS_ORDER = ['registered', 'inProgress', 'notGoing'];
const DAY_ORDER = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'own'];
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * What a column sorts by: a value that groups alike answers (null = not answered, always last). Travel groups own
 * cars, van drivers, then passengers; Diet groups the same dietary choices (no restrictions first), then allergies.
 */
export function sortValue(r: AttendeeRow, col: AttendeeColumn): string | number | null {
  switch (col) {
    case 'name': return r.name;
    case 'status': return STATUS_ORDER.indexOf(r.status);
    case 'registeredOn': return r.status === 'registered' ? r.submittedAt : null;
    case 'days': return r.arrive || r.depart ? `${pad(DAY_ORDER.indexOf(r.arrive ?? ''))}${pad(DAY_ORDER.indexOf(r.depart ?? ''))}` : null;
    case 'from': return r.homePlace || null;
    case 'travel': return r.travelMode === 'car' ? `a${pad(r.carSeats ?? 4)}` : r.travelMode === 'ride' ? (r.vanDriver ? 'b' : 'c') : null;
    case 'room': return r.room;
    case 'chef': return r.chef ? 0 : 1;
    case 'kitchen': return r.shifts;
    case 'diet': {
      const diets = withoutRestrictions(r.diet) ? '' : DIETS.filter((d) => r.diet.includes(d)).map((d) => pad(DIETS.indexOf(d))).join('.');
      return `${diets ? `b${diets}` : 'a'}|${r.allergy ? `b${r.allergy}` : 'a'}`;
    }
  }
}

/** The rows sorted by a column (click again: reversed); unanswered values last either way, ties by name. */
export function sortAttendees(rows: AttendeeRow[], col: AttendeeColumn, dir: SortDir, lang: string): AttendeeRow[] {
  const coll = new Intl.Collator(lang, { sensitivity: 'base', numeric: true });
  const cmp = (a: string | number, b: string | number) => (typeof a === 'number' && typeof b === 'number' ? a - b : coll.compare(String(a), String(b)));
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = sortValue(a, col), vb = sortValue(b, col);
    if (va == null || vb == null) return va == null && vb == null ? coll.compare(a.name, b.name) : va == null ? 1 : -1;
    return sign * cmp(va, vb) || coll.compare(a.name, b.name);
  });
}
