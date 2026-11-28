import type { TransportPerson } from '../../shared/types';
import type { SortDir } from './sortRows';

/** The columns of the groups' tables; each title sorts every group the same way (click again: reversed). */
export const TRANSPORT_COLUMNS = [['name', 'm.name'], ['from', 'm.trFrom'], ['how', 'm.trHow'], ['licence', 'm.trLicence']] as const;
export type TransportColumn = (typeof TRANSPORT_COLUMNS)[number][0];
export type TransportSort = { col: TransportColumn; dir: SortDir };

/**
 * What a column sorts by. Travel: own cars (by seats), then people seated by the organisers (drivers first), then
 * people needing a lift. Licence: van drivers, other licences, then no licence; not answered last.
 */
export function transportSortValue(m: TransportPerson, col: TransportColumn): string | number | null {
  switch (col) {
    case 'name': return m.name;
    case 'from': return m.homePlace || null;
    case 'how': return m.travelMode === 'car' ? `a${10 - (m.carSeats ?? 4)}` : m.rideTo ? (m.rideTo.driver ? 'b' : `c${m.rideTo.name}`) : m.travelMode === 'ride' ? 'd' : null;
    case 'licence': return m.travelMode === 'car' || m.licence ? (m.vanDriver ? 'a' : 'b') : m.licence == null ? null : 'c';
  }
}

