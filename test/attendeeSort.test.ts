import { describe, expect, it } from 'vitest';
import { sortAttendees } from '../src/lib/attendeeSort';
import type { AttendeeRow } from '../shared/types';

const row = (name: string, more: Partial<AttendeeRow> = {}): AttendeeRow => ({
  name, email: `${name.toLowerCase()}@example.com`, firstName: name, lastName: 'Example', nickname: null, invited: true,
  status: 'registered', submittedAt: '2026-12-01T10:00:00Z', arrive: 'Sat', depart: 'Wed', homePlace: 'Brno',
  travelMode: 'ride', carSeats: null, vanDriver: false, chef: false, cook: true, clean: true, shifts: 2, room: 'Uors',
  diet: [], allergy: '', going: 'yes', activities: [], activityOther: null, skipassDays: null, ...more,
});
const names = (rows: AttendeeRow[]) => rows.map((r) => r.name);

describe('sorting the Attendees table', () => {
  const rows = [
    row('Delta', { travelMode: 'ride', diet: ['vegan'] }),
    row('Alfa', { travelMode: 'car', carSeats: 4, diet: [] }),
    row('Echo', { travelMode: null, diet: ['vegetarian'], allergy: 'nuts' }),
    row('Bravo', { travelMode: 'ride', vanDriver: true, diet: ['vegetarian'] }),
    row('Charlie', { travelMode: 'ride', diet: ['vegetarian'] }),
  ];
  it('by name, and the other way round', () => {
    expect(names(sortAttendees(rows, 'name', 'asc', 'en'))).toEqual(['Alfa', 'Bravo', 'Charlie', 'Delta', 'Echo']);
    expect(names(sortAttendees(rows, 'name', 'desc', 'en'))).toEqual(['Echo', 'Delta', 'Charlie', 'Bravo', 'Alfa']);
  });
  it('travel groups by type: own car, van driver, passengers; not answered last either way', () => {
    expect(names(sortAttendees(rows, 'travel', 'asc', 'en'))).toEqual(['Alfa', 'Bravo', 'Charlie', 'Delta', 'Echo']);
    expect(names(sortAttendees(rows, 'travel', 'desc', 'en'))).toEqual(['Charlie', 'Delta', 'Bravo', 'Alfa', 'Echo']);
  });
  it('diet groups the same choices together (no restrictions first, allergies after the plain choice)', () => {
    expect(names(sortAttendees(rows, 'diet', 'asc', 'en'))).toEqual(['Alfa', 'Bravo', 'Charlie', 'Echo', 'Delta']);
  });
  it('status, days, room, chef and kitchen sort too; ties keep name order', () => {
    const more = [row('Gamma', { status: 'notGoing', arrive: null, depart: null }), row('Beta', { status: 'inProgress', arrive: 'Sun', chef: true, shifts: 3, room: null }), row('Alpha')];
    expect(names(sortAttendees(more, 'status', 'asc', 'en'))).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(names(sortAttendees(more, 'days', 'asc', 'en'))).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(names(sortAttendees(more, 'room', 'asc', 'en'))).toEqual(['Alpha', 'Gamma', 'Beta']);
    expect(names(sortAttendees(more, 'chef', 'asc', 'en'))).toEqual(['Beta', 'Alpha', 'Gamma']);
    expect(names(sortAttendees(more, 'kitchen', 'desc', 'en'))).toEqual(['Beta', 'Alpha', 'Gamma']);
    expect(names(sortAttendees(more, 'registeredOn', 'asc', 'en'))).toEqual(['Alpha', 'Beta', 'Gamma']);
  });
});
