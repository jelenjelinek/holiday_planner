import { useState, type DragEvent, type ReactElement } from 'react';
import { Alert, Badge, Button, ButtonGroup, Card, Form } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { SeatArea, SeatPerson, SeatingVehicle } from '../../../shared/types';
import { useMoveSeat, useMoveVehicle, useSeating } from '../../api/hooks';
import { errorText } from '../../lib/errors';
import { canDrive, isCompanyVan } from '../../../shared/constants';
import { vanName } from '../../lib/seedText';
import { vehicleArt } from '../../lib/vehicles';
import { NAME_COLLATION } from '../../lib/names';
import { SEAT, VAN, VehicleBody, seatRows, vehicleLayout } from './VehicleArt';
import { placeName } from '../../lib/placeName';

type Direction = 'to' | 'back';
const DRAG_TYPE = 'text/x-holiday-person';
const NO_AREA = '';

/**
 * The parking lot: one area per starting place (the DEPARTURES and own cars' places), each with the people from there still waiting
 * for a seat and the vans and cars parked there. Drag a person onto a seat (any area), or click a person and then a
 * free seat; "Move to waiting" or dropping on a waiting list takes them out. A van's "Departs from" moves it to
 * another area. To Scuol and back home are planned separately.
 */
export function SeatingPlan() {
  const { t } = useTranslation();
  const [direction, setDirection] = useState<Direction>('to');
  const plan = useSeating(direction);
  const move = useMoveSeat();
  const moveVan = useMoveVehicle();
  const [picked, setPicked] = useState<string | null>(null);
  // A move refused here before asking the server (the same rule the server checks).
  const [refused, setRefused] = useState<string | null>(null);
  const data = plan.data;
  const seatedEmails = new Set(data?.vehicles.flatMap((v) => [...v.slots, ...v.extra].filter(Boolean).map((p) => p!.email)) ?? []);
  const pickedSeated = !!picked && seatedEmails.has(picked);
  const everyone = new Map([...(data?.waiting ?? []), ...(data?.vehicles ?? []).flatMap((v) => [...v.slots, ...v.extra]).filter((p): p is SeatPerson => !!p)].map((p) => [p.email, p]));
  // A van's driver seat needs a driving licence: not offered to (and no drop for) someone without one.
  const mayDrive = (email: string | null) => { const p = email ? everyone.get(email) : undefined; return !p || canDrive(p); };

  const place = (email: string, vehicleId: string | null, seatIndex: number | null) => {
    setPicked(null);
    setRefused(null);
    if (vehicleId === null && !seatedEmails.has(email)) return; // already waiting
    const v = data?.vehicles.find((x) => x.id === vehicleId);
    if (v && v.kind !== 'car' && seatIndex === 0 && !mayDrive(email)) { setRefused(t('errors.no_licence')); return; }
    move.mutate({ direction, email, vehicleId, seatIndex });
  };
  const allowDrop = (e: DragEvent) => { if (e.dataTransfer.types.includes(DRAG_TYPE)) e.preventDefault(); };
  const dropTo = (vehicleId: string | null, seatIndex: number | null) => (e: DragEvent) => {
    e.preventDefault();
    const email = e.dataTransfer.getData(DRAG_TYPE);
    if (email) place(email, vehicleId, seatIndex);
  };

  // Areas: every area with people waiting or vehicles parked, alphabetical; people without a start place last.
  const areaOf = new Map<string, SeatArea>();
  for (const p of data?.waiting ?? []) if (p.area) areaOf.set(p.area.key, p.area);
  for (const v of data?.vehicles ?? []) if (v.area) areaOf.set(v.area.key, v.area);
  const areaName = (a: SeatArea) => placeName(t, a);
  const keys = [...areaOf.keys()].sort((a, b) => areaName(areaOf.get(a)!).localeCompare(areaName(areaOf.get(b)!), NAME_COLLATION));
  // Every van (passenger or cargo) has the same size: long enough for the van with the most rows.
  const vanRows = Math.max(2, ...(data?.vehicles ?? []).filter((v) => isCompanyVan(v.kind)).map((v) => seatRows(vehicleArt(v.kind), v.seats).length));
  if (data && (data.waiting.some((p) => !p.area) || data.vehicles.some((v) => !v.area))) keys.push(NO_AREA);

  const chip = (p: SeatPerson, fixed = false) => (
    <button key={p.email} type="button" className={`seat-person${picked === p.email ? ' picked' : ''}`} draggable={!fixed}
      aria-pressed={picked === p.email} disabled={fixed}
      title={[p.name, p.rideWith.length ? t('m.seatRideWith', { names: p.rideWith.join(', ') }) : '', fixed ? t('m.seatOwnerStays') : ''].filter(Boolean).join(' · ')}
      onDragStart={(e) => { e.dataTransfer.setData(DRAG_TYPE, p.email); e.dataTransfer.effectAllowed = 'move'; }}
      onClick={(e) => { e.stopPropagation(); setPicked(picked === p.email ? null : p.email); }}>
      <span className="seat-name">{p.name}</span>
      {p.vanDriver && <span className="seat-tag">{t('m.seatVanDriver')}</span>}
      {p.rideWith.length > 0 && <span className="seat-tag seat-wish">{t('m.seatRideWith', { names: p.rideWith.join(', ') })}</span>}
    </button>
  );

  return (
    <Card body>
      <div className="seating-bar d-flex align-items-center gap-3 flex-wrap mb-2">
        <h2 className="h5 mb-0 me-auto">{t('m.seatTitle')}</h2>
        {data && <span className="small">{t('m.seatSummary', { seated: seatedEmails.size, waiting: data.waiting.length, own: data.onOwn })}</span>}
        <Button size="sm" variant="outline-primary" disabled={!pickedSeated} onClick={() => picked && place(picked, null, null)}>{t('m.seatToWaiting')}</Button>
        <ButtonGroup size="sm" aria-label={t('m.seatDirection')}>
          {(['to', 'back'] as const).map((d) => (
            <Button key={d} variant={direction === d ? 'primary' : 'outline-primary'} aria-pressed={direction === d}
              onClick={() => { setDirection(d); setPicked(null); move.reset(); }}>{t(d === 'to' ? 'm.seatTo' : 'm.seatBack')}</Button>
          ))}
        </ButtonGroup>
      </div>
      <p className="small mb-3">{t('m.seatHint')}</p>
      {(refused || move.error || moveVan.error) && (
        <Alert variant="warning" className="py-2" dismissible onClose={() => { setRefused(null); move.reset(); moveVan.reset(); }}>{refused ?? errorText(t, move.error ?? moveVan.error)}</Alert>
      )}
      {data && keys.map((key) => {
        const waiting = data.waiting.filter((p) => (p.area?.key ?? NO_AREA) === key);
        const parked = data.vehicles.filter((v) => (v.area?.key ?? NO_AREA) === key);
        const free = parked.reduce((n, v) => n + Math.max(0, v.seats - v.slots.filter(Boolean).length - v.extra.length), 0);
        return (
          <section key={key || '-'} className="lot-area">
            <div className="d-flex align-items-baseline gap-3 flex-wrap mb-2">
              <h3 className="h6 mb-0 fw-bold">{key ? areaName(areaOf.get(key)!) : t('m.seatNoGroup')}</h3>
              <span className="small">{t('m.lotAreaSummary', { waiting: waiting.length, free })}</span>
            </div>
            <div className="lot-area-body">
              <div className={`lot-waiting${pickedSeated ? ' seat-target' : ''}`} onDragOver={allowDrop} onDrop={dropTo(null, null)}
                onClick={() => { if (pickedSeated) place(picked!, null, null); }}>
                <div className="small fw-semibold mb-1">{t('m.seatWaiting')} <Badge bg={waiting.length ? 'warning' : 'success'}>{waiting.length}</Badge></div>
                {waiting.length === 0 ? <div className="small">{t('m.seatNobody')}</div>
                  : <div className="d-flex flex-wrap gap-1">{waiting.map((p) => chip(p))}</div>}
              </div>
              <div className="lot-bays">
                {parked.length === 0 && <div className="lot-empty small">{t('m.lotEmpty')}</div>}
                {parked.map((v) => (
                  <Vehicle key={v.id} v={v} areas={data.areas} areaName={areaName} vanRows={vanRows} picked={picked} pickedMayDrive={mayDrive(picked)} chip={chip} allowDrop={allowDrop}
                    onSeat={(i) => picked && place(picked, v.id, i)} dropTo={(i) => dropTo(v.id, i)}
                    onArea={(area) => moveVan.mutate({ id: v.id, area })} />
                ))}
              </div>
            </div>
          </section>
        );
      })}
    </Card>
  );
}

function Vehicle({ v, areas, areaName, vanRows, picked, pickedMayDrive, chip, onSeat, allowDrop, dropTo, onArea }: {
  v: SeatingVehicle; areas: SeatArea[]; areaName: (a: SeatArea) => string; vanRows: number; picked: string | null; pickedMayDrive: boolean; chip: (p: SeatPerson, fixed?: boolean) => ReactElement;
  onSeat: (seatIndex: number) => void; allowDrop: (e: DragEvent) => void; dropTo: (seatIndex: number) => (e: DragEvent) => void;
  onArea: (area: string) => void;
}) {
  const { t } = useTranslation();
  const car = v.kind === 'car';
  const title = car ? t('trip.carName', { name: v.name }) : vanName(t, v);
  const taken = v.slots.filter(Boolean).length + v.extra.length;
  const { rows, width, height, cabin } = vehicleLayout(vehicleArt(v.kind), v.seats, vanRows);
  const size = { width, height };
  return (
    <div className="lot-bay">
      <div className="lot-bay-head">
        <span className="fw-semibold text-truncate" title={title}>{title}</span>
        <Badge bg={taken > v.seats ? 'danger' : taken === v.seats ? 'success' : 'light'} text={taken < v.seats ? 'dark' : undefined} className="border">{taken}/{v.seats}</Badge>
      </div>
      {/* Drawn from above, front at the top; seats sit over the cabin. */}
      <div className={`vehicle vehicle-${car ? 'car' : v.kind === 'cargo' ? 'cargo' : 'van'}`} style={size}>
        <VehicleBody kind={vehicleArt(v.kind)} rows={rows.length} h={height} />
        <div className="vehicle-cabin" style={cabin}>
          {rows.map((row, r) => (
            <div key={r} className={`seat-row${r === 0 ? ' seat-row-front' : ''}`}
              // A van's two front seats span the whole front row. Its back rows keep three places, so a short row
              // (the 6-seater's last seat) sits on the left side, leaving the aisle by the sliding door. Car seats: fixed squares.
              style={{
                gridTemplateColumns: car ? `repeat(${row.length}, ${SEAT.w}px)` : r === 0 ? `repeat(${row.length}, minmax(0, 1fr))` : `repeat(3, ${SEAT.w}px)`,
                marginTop: !car && r === 1 ? VAN.rearTop - SEAT.h - SEAT.gap : undefined,
              }}>
              {row.map((i) => {
                const p = v.slots[i] ?? null;
                const driver = i === 0;
                // The picked person has no driving licence: the van's driver seat is not offered.
                const closed = !car && driver && !!picked && !pickedMayDrive;
                const label = closed ? t('errors.no_licence') : driver ? t('m.seatDriverOf', { vehicle: title }) : t('m.seatFreeOf', { n: i, vehicle: title });
                return (
                  <div key={i} className={`seat${driver ? ' seat-driver' : ''}${!p && picked && !closed ? ' seat-target' : ''}`}
                    onDragOver={p ? undefined : allowDrop} onDrop={p ? undefined : dropTo(i)}>
                    {driver && <span className="steering" aria-hidden="true" />}
                    {p ? chip(p, car && driver) : (
                      <button type="button" className="seat-free" disabled={!picked || closed} aria-label={label} title={label} onClick={() => onSeat(i)}>
                        {driver ? t('m.seatDriverShort') : t('m.seatFree')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
          {/* Vans: what is left behind the last row is for luggage; the cargo van's label stretches over its cargo area. */}
          {!car && <div className="vehicle-luggage">{t(v.kind === 'cargo' ? 'm.seatCargo' : 'm.seatLuggage')}</div>}
        </div>
      </div>
      {!car && (
        <Form.Select size="sm" className="mt-2" aria-label={t('m.lotDepartsFrom', { vehicle: title })} title={t('m.lotDepartsFrom', { vehicle: title })}
          value={v.area?.key ?? ''} onChange={(e) => onArea(e.target.value)}>
          {/* The van's own area is always listed, even when it is not one of the usual departure places. */}
          {!v.area && <option value="">—</option>}
          {v.area && !areas.some((a) => a.key === v.area!.key) && <option value={v.area.key}>{t('m.lotFrom', { name: areaName(v.area) })}</option>}
          {areas.map((a) => <option key={a.key} value={a.key}>{t('m.lotFrom', { name: areaName(a) })}</option>)}
        </Form.Select>
      )}
      {v.extra.length > 0 && (
        <div className="mt-2 small">
          <Badge bg="danger" className="me-1">{t('m.seatOver')}</Badge>
          <span className="d-inline-flex flex-wrap gap-1 align-middle">{v.extra.map((p) => chip(p))}</span>
        </div>
      )}
    </div>
  );
}
