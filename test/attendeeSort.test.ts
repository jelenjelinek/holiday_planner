import { describe, expect, it } from 'vitest';
import { sortAttendees } from '../src/lib/attendeeSort';
import type { AttendeeRow } from '../shared/types';

const row = (name: string, more: Partial<AttendeeRow> = {}): AttendeeRow => ({
  name, email: `${name.toLowerCase()}@example.com`, firstName: name, lastName: 'Example', nickname: null, invited: true,
  status: 'registered', submittedAt: '2026-12-01T10:00:00Z', arrive: 'Sat', depart: 'Wed', homePlace: 'Brno',
  travelMode: 'ride', carSeats: null, vanDriver: false, chef: false, cook: true, clean: true, shifts: 2, room: 'Uors',
  diet: [], allergy: '', going: 'yes', activities: [], skipassDays: null, ...more,
});
const names = (rows: AttendeeRow[]) => rows.map((r) => r.name);

describe('sorting the Attendees table', () => {
  const rows = [
    row('Delta', { travelMode: 'ride', diet: ['vegan'] }),
    row('Alfa', { travelMode: 'car', carSeats: 4, diet: [] }),
    row('Echo', { travelMode: null, diet: ['vegetarian'], allergy: 'nuts' }),
    row('Bravo', { travelMode: 'ride', vanDriver: true, diet: ['vegetarian'] }),
    row('Carol', { travelMode: 'ride', diet: ['vegetarian'] }),
  ];
  it('by name, and the other way round', () => {
    expect(names(sortAttendees(rows, 'name', 'asc'))).toEqual(['Alfa', 'Bravo', 'Carol', 'Delta', 'Echo']);
    expect(names(sortAttendees(rows, 'name', 'desc'))).toEqual(['Echo', 'Delta', 'Carol', 'Bravo', 'Alfa']);
    // The UI is English, but names sort the Czech way: Č after C, Ch after H (why the rows above have no name starting with Ch).
    const czech = ['Hana', 'Chrudoš', 'Čestmír', 'Cyril'].map((n) => row(n));
    expect(names(sortAttendees(czech, 'name', 'asc'))).toEqual(['Cyril', 'Čestmír', 'Hana', 'Chrudoš']);
  });
  it('travel groups by type: own car, van driver, passengers; not answered last either way', () => {
    expect(names(sortAttendees(rows, 'travel', 'asc'))).toEqual(['Alfa', 'Bravo', 'Carol', 'Delta', 'Echo']);
    expect(names(sortAttendees(rows, 'travel', 'desc'))).toEqual(['Carol', 'Delta', 'Bravo', 'Alfa', 'Echo']);
  });
  it('diet groups the same choices together (no restrictions first, allergies after the plain choice)', () => {
    expect(names(sortAttendees(rows, 'diet', 'asc'))).toEqual(['Alfa', 'Bravo', 'Carol', 'Echo', 'Delta']);
  });
  it('status, days, room, chef and kitchen sort too; ties keep name order', () => {
    const more = [row('Gamma', { status: 'notGoing', arrive: null, depart: null }), row('Beta', { status: 'inProgress', arrive: 'Sun', chef: true, shifts: 3, room: null }), row('Alpha')];
    expect(names(sortAttendees(more, 'status', 'asc'))).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(names(sortAttendees(more, 'days', 'asc'))).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(names(sortAttendees(more, 'room', 'asc'))).toEqual(['Alpha', 'Gamma', 'Beta']);
    expect(names(sortAttendees(more, 'chef', 'asc'))).toEqual(['Beta', 'Alpha', 'Gamma']);
    expect(names(sortAttendees(more, 'kitchen', 'desc'))).toEqual(['Beta', 'Alpha', 'Gamma']);
    expect(names(sortAttendees(more, 'registeredOn', 'asc'))).toEqual(['Alpha', 'Beta', 'Gamma']);
  });
});

describe('sorting the Transport tables', async () => {
  const { sortRows } = await import('../src/lib/sortRows');
  const { transportSortValue } = await import('../src/lib/transportSort');
  const person = (name: string, more: object = {}) => ({ email: `${name}@example.com`, name, homePlace: 'Brno', travelMode: 'ride' as const, carSeats: null, roofBox: false, licence: null, vanDriver: false, rideTo: null, ...more });
  const people = [
    person('Dora', { licence: false }),
    person('Ada', { travelMode: 'car', carSeats: 4 }),
    person('Cyril', { licence: true, rideTo: { kind: 'van', name: 'Van 1', driver: false } }),
    person('Bob', { licence: true, vanDriver: true, rideTo: { kind: 'van', name: 'Van 1', driver: true } }),
    person('Emil', { travelMode: null, homePlace: null }),
  ];
  const names = (col: 'name' | 'from' | 'how' | 'licence', dir: 'asc' | 'desc' = 'asc') => sortRows(people, (m) => transportSortValue(m as never, col), dir, (m) => m.name).map((m) => m.name);
  it('travel: own cars, then drivers and passengers placed, then people needing a lift; not answered last', () => {
    expect(names('how')).toEqual(['Ada', 'Bob', 'Cyril', 'Dora', 'Emil']);
    expect(names('how', 'desc')).toEqual(['Dora', 'Cyril', 'Bob', 'Ada', 'Emil']);
  });
  it('licence: van drivers, other licences (own-car drivers have one), no licence; not answered last', () => {
    expect(names('licence')).toEqual(['Bob', 'Ada', 'Cyril', 'Dora', 'Emil']);
  });
  it('start and name', () => {
    expect(names('from')).toEqual(['Ada', 'Bob', 'Cyril', 'Dora', 'Emil']);
    expect(names('name', 'desc')).toEqual(['Emil', 'Dora', 'Cyril', 'Bob', 'Ada']);
  });
});
