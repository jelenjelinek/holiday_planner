// The managers' list of people registering: one row per person who has started the questionnaire.
import { attendeeStatus } from '../../shared/constants';
import type { AttendeeRow } from '../../shared/types';

export { attendeeStatus };

interface PersonIn {
  email: string; nickname: string | null; going: string | null; submittedAt: string | null; arrive: string | null; depart: string | null;
  homePlace: string | null; travelMode: string | null; carSeats: number | null; vanDriver: boolean; diet: string[]; allergy: string;
  activities?: string[]; activityOther?: string | null; skipassDays?: 0 | 1 | 2 | null;
}
interface EmployeeIn { email: string; firstName: string; lastName: string; active: boolean }

/** Czech alphabetical order (Č after C, Ch after H, Ř after R …), case- and accent-aware. */
const collator = new Intl.Collator('cs', { sensitivity: 'base' });

export function buildAttendees(
  people: PersonIn[],
  employees: EmployeeIn[],
  shifts: { email: string; role: string }[],
  beds: { email: string; roomId: string }[],
  rooms: { id: string; name: string }[],
  nameOf: (email: string) => string = (e) => e.split('@')[0]!,
): AttendeeRow[] {
  const emp = new Map(employees.map((e) => [e.email, e]));
  const rows = people.map((p): AttendeeRow => {
    const e = emp.get(p.email);
    const mine = shifts.filter((s) => s.email === p.email);
    const bed = beds.find((b) => b.email === p.email);
    return {
      email: p.email,
      name: nameOf(p.email),
      // Name from the invite list; people not on it show their nickname (or the start of their email).
      firstName: e?.firstName ?? '',
      lastName: e?.lastName ?? '',
      nickname: p.nickname || null,
      // Someone a later import left out keeps their name but no longer counts as invited.
      invited: !!e?.active,
      status: attendeeStatus(p),
      submittedAt: p.submittedAt,
      arrive: p.arrive,
      depart: p.depart,
      homePlace: p.homePlace,
      travelMode: p.travelMode === 'car' || p.travelMode === 'ride' ? p.travelMode : null,
      carSeats: p.carSeats,
      vanDriver: p.vanDriver,
      chef: mine.some((s) => s.role === 'chef'),
      cook: mine.some((s) => s.role === 'chef' || s.role === 'cook'),
      clean: mine.some((s) => s.role === 'clean'),
      shifts: mine.length,
      room: bed ? rooms.find((r) => r.id === bed.roomId)?.name ?? null : null,
      diet: p.diet,
      allergy: p.allergy,
      going: p.going === 'yes' || p.going === 'no' || p.going === 'maybe' ? p.going : null,
      activities: p.activities ?? [],
      activityOther: p.activityOther ?? null,
      skipassDays: p.skipassDays ?? null,
    };
  });
  // Alphabetical by the name everyone sees (Czech order).
  return rows.sort((a, b) => collator.compare(a.name, b.name) || a.email.localeCompare(b.email));
}
