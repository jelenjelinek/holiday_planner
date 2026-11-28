import { useState } from 'react';
import { Badge, Card, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { SortableTh } from '../../components/SortableTh';
import { nextSort, sortRows } from '../../lib/sortRows';
import { TRANSPORT_COLUMNS as COLUMNS, transportSortValue, type TransportColumn as Column, type TransportSort as Sort } from '../../lib/transportSort';
import type { TransportPerson } from '../../../shared/types';
import { useTransport, useTrip } from '../../api/hooks';
import { vanName } from '../../lib/seedText';
import { SeatingPlan } from './Seating';

/**
 * People going, grouped by where they start: who needs a lift, who brings a car (and seats), who can drive a van.
 * Someone placed on the seating plan shows their seat on the way to Scuol and no longer counts as needing a lift.
 */
export function Transport() {
  const { t } = useTranslation();
  const tr = useTransport();
  const [sort, setSort] = useState<Sort>({ col: 'name', dir: 'asc' });
  const onSort = (col: Column) => setSort((s) => nextSort(s, col));
  if (!tr.data) return null;
  const { groups, noStart } = tr.data;
  return (
    <Stack gap={3}>
      <h1 className="h3">{t('m.nav.transport')}</h1>
      <SeatingPlan />
      <p className="mb-0">{t('m.trLead')}</p>
      {groups.length === 0 && noStart.length === 0 && <Card body>{t('m.trEmpty')}</Card>}
      {groups.map((g) => {
        const lift = g.members.filter((m) => m.travelMode !== 'car' && !m.rideTo).length;
        const cars = g.members.filter((m) => m.travelMode === 'car');
        const freeSeats = cars.reduce((n, m) => n + (m.carSeats ?? 4) - 1, 0);
        const vanDrivers = g.members.filter((m) => m.vanDriver).length;
        return (
          <Card key={g.key} className="transport-group">
            <Card.Header>
              <h2 className="h5">{t(`places.${g.key}`, { defaultValue: g.name })}</h2>
              <span className="small">{t('m.trSummary', { people: g.members.length, lift, cars: cars.length, seats: freeSeats, vans: vanDrivers })}</span>
            </Card.Header>
            <People people={g.members} sort={sort} onSort={onSort} />
          </Card>
        );
      })}
      {noStart.length > 0 && (
        <Card className="transport-group">
          <Card.Header><h2 className="h5">{t('m.trNoStart')}</h2></Card.Header>
          <People people={noStart} sort={sort} onSort={onSort} />
        </Card>
      )}
    </Stack>
  );
}

function People({ people, sort, onSort }: { people: TransportPerson[]; sort: Sort; onSort: (col: Column) => void }) {
  const { t, i18n } = useTranslation();
  const trip = useTrip();
  // A rented van by its name in the UI language (the seat answer carries the stored name).
  const van = (name: string) => {
    const v = trip.data?.vehicles.find((x) => x.kind !== 'car' && x.name === name);
    return v ? vanName(t, v) : name;
  };
  return (
    // Same fixed columns in every group, so the groups line up under each other.
    <Table className="mb-0 mgr-table transport-people">
      <colgroup><col style={{ width: '24%' }} /><col style={{ width: '22%' }} /><col style={{ width: '34%' }} /><col style={{ width: '20%' }} /></colgroup>
      <thead><tr>{COLUMNS.map(([col, label]) => <SortableTh key={col} label={t(label)} on={sort.col === col} dir={sort.dir} onSort={() => onSort(col)} />)}</tr></thead>
      <tbody>
        {sortRows(people, (m) => transportSortValue(m, sort.col), sort.dir, i18n.language, (m) => m.name).map((m) => (
          <tr key={m.email}>
            <td className="mgr-name">{m.name}</td>
            <td>{m.homePlace || '—'}</td>
            <td>
              {m.travelMode === 'car' ? `${t('m.trCar')} · ${t('m.trSeats', { passengers: (m.carSeats ?? 4) - 1 })}${m.roofBox ? ` · ${t('m.trRoofBox')}` : ''}`
                : m.rideTo ? t(m.rideTo.driver ? 'm.trDrives' : 'm.trSeatIn', { vehicle: m.rideTo.kind === 'car' ? t('trip.carName', { name: van(m.rideTo.name) }) : van(m.rideTo.name) })
                : m.travelMode === 'ride' ? t('m.trLift') : '—'}
            </td>
            <td>
              {m.travelMode === 'car' || m.licence ? t('q.yes') : m.licence == null ? '—' : t('q.no')}
              {m.vanDriver && <Badge bg="primary" className="ms-2">{t('m.trVan')}</Badge>}
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
