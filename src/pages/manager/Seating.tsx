import { useState, type DragEvent } from 'react';
import { Alert, Badge, Button, ButtonGroup, Card } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { SeatPerson, SeatingVehicle } from '../../../shared/types';
import { useMoveSeat, useSeating } from '../../api/hooks';
import { errorText } from '../../lib/errors';

type Direction = 'to' | 'back';
const DRAG_TYPE = 'text/x-holiday-person';

/**
 * Seat columns, front (left) to back, each listed top to bottom. The vehicle faces left, so its left side is at the
 * bottom: the driver (seat 0) sits bottom front, the front passenger above. The other seats go in columns of up to
 * three, spread evenly (8 seats: 2 | 3 | 3; 6 seats: 2 | 2 | 2; 5 seats: 2 | 3).
 */
export function seatColumns(seats: number): number[][] {
  const cols: number[][] = [seats > 1 ? [1, 0] : [0]];
  const rest = Math.max(0, seats - 2);
  const n = Math.ceil(rest / 3);
  let next = 2;
  for (let c = 0; c < n; c++) {
    const size = Math.floor(rest / n) + (c < rest % n ? 1 : 0);
    cols.push(Array.from({ length: size }, (_, k) => next + k));
    next += size;
  }
  return cols;
}

/**
 * Seating plan: every vehicle drawn from above (front at the top, driver front left), people going still without a
 * seat grouped by travel group. Drag a person onto a seat, or click a person and then a free seat; "Move to waiting"
 * (or dropping on the waiting list) takes them out. To Scuol and back home are planned separately.
 */
export function SeatingPlan() {
  const { t } = useTranslation();
  const [direction, setDirection] = useState<Direction>('to');
  const plan = useSeating(direction);
  const move = useMoveSeat();
  const [picked, setPicked] = useState<string | null>(null);
  const data = plan.data;
  const seatedEmails = new Set(data?.vehicles.flatMap((v) => [...v.slots, ...v.extra].filter(Boolean).map((p) => p!.email)) ?? []);

  const place = (email: string, vehicleId: string | null, seatIndex: number | null) => {
    setPicked(null);
    if (vehicleId === null && !seatedEmails.has(email)) return; // already waiting
    move.mutate({ direction, email, vehicleId, seatIndex });
  };
  const allowDrop = (e: DragEvent) => { if (e.dataTransfer.types.includes(DRAG_TYPE)) e.preventDefault(); };
  const dropTo = (vehicleId: string | null, seatIndex: number | null) => (e: DragEvent) => {
    e.preventDefault();
    const email = e.dataTransfer.getData(DRAG_TYPE);
    if (email) place(email, vehicleId, seatIndex);
  };

  const seatedCount = seatedEmails.size;
  const groups = new Map<string, SeatPerson[]>();
  for (const p of data?.waiting ?? []) groups.set(p.group ?? '', [...(groups.get(p.group ?? '') ?? []), p]);
  const groupNames = [...groups.keys()].sort((a, b) => (!a ? 1 : !b ? -1 : a.localeCompare(b, 'cs')));
  const pickedSeated = !!picked && seatedEmails.has(picked);

  const chip = (p: SeatPerson, fixed = false) => (
    <button key={p.email} type="button" className={`seat-person${picked === p.email ? ' picked' : ''}`} draggable={!fixed}
      aria-pressed={picked === p.email} disabled={fixed} title={fixed ? `${p.name} · ${t('m.seatOwnerStays')}` : p.name}
      onDragStart={(e) => { e.dataTransfer.setData(DRAG_TYPE, p.email); e.dataTransfer.effectAllowed = 'move'; }}
      onClick={(e) => { e.stopPropagation(); setPicked(picked === p.email ? null : p.email); }}>
      <span className="seat-name">{p.name}</span>
      {p.vanDriver && <span className="seat-tag">{t('m.seatVanDriver')}</span>}
    </button>
  );

  return (
    <Card body>
      <div className="d-flex align-items-center gap-3 flex-wrap mb-2">
        <h2 className="h5 mb-0 me-auto">{t('m.seatTitle')}</h2>
        {data && <span className="small">{t('m.seatSummary', { seated: seatedCount, waiting: data.waiting.length, own: data.onOwn })}</span>}
        <ButtonGroup size="sm" aria-label={t('m.seatDirection')}>
          {(['to', 'back'] as const).map((d) => (
            <Button key={d} variant={direction === d ? 'primary' : 'outline-primary'} aria-pressed={direction === d}
              onClick={() => { setDirection(d); setPicked(null); move.reset(); }}>{t(d === 'to' ? 'm.seatTo' : 'm.seatBack')}</Button>
          ))}
        </ButtonGroup>
      </div>
      <p className="small mb-3">{t('m.seatHint')}</p>
      {move.error && <Alert variant="warning" className="py-2" dismissible onClose={() => move.reset()}>{errorText(t, move.error)}</Alert>}
      {data && (
        <div className="seating">
          <div className={`seating-waiting${pickedSeated ? ' seat-target' : ''}`} onDragOver={allowDrop} onDrop={dropTo(null, null)}
            onClick={() => { if (pickedSeated) place(picked!, null, null); }}>
            <div className="d-flex align-items-center gap-2 mb-2">
              <h3 className="h6 mb-0 me-auto">{t('m.seatWaiting')}</h3>
              <Badge bg={data.waiting.length ? 'warning' : 'success'}>{data.waiting.length}</Badge>
            </div>
            <Button size="sm" variant="outline-primary" className="w-100 mb-2" disabled={!pickedSeated}
              onClick={(e) => { e.stopPropagation(); if (picked) place(picked, null, null); }}>{t('m.seatToWaiting')}</Button>
            {data.waiting.length === 0 && <p className="small mb-0">{t('m.seatNobody')}</p>}
            {groupNames.map((g) => (
              <div key={g || '-'} className="mb-2">
                <div className="small fw-semibold">{g || t('m.seatNoGroup')}</div>
                <div className="d-flex flex-wrap gap-1">{groups.get(g)!.map((p) => chip(p))}</div>
              </div>
            ))}
          </div>
          <div className="seating-vehicles">
            {data.vehicles.map((v) => (
              <Vehicle key={v.id} v={v} picked={picked} chip={chip} allowDrop={allowDrop}
                onSeat={(i) => picked && place(picked, v.id, i)} dropTo={(i) => dropTo(v.id, i)} />
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function Vehicle({ v, picked, chip, onSeat, allowDrop, dropTo }: {
  v: SeatingVehicle; picked: string | null; chip: (p: SeatPerson, fixed?: boolean) => React.ReactElement;
  onSeat: (seatIndex: number) => void; allowDrop: (e: DragEvent) => void; dropTo: (seatIndex: number) => (e: DragEvent) => void;
}) {
  const { t } = useTranslation();
  const car = v.kind === 'car';
  const title = car ? t('trip.carName', { name: v.name }) : v.name;
  const taken = v.slots.filter(Boolean).length + v.extra.length;
  return (
    <div className="seat-vehicle">
      <div className="d-flex align-items-baseline gap-2 flex-wrap mb-2">
        <span className="fw-semibold">{title}</span>
        <span className="small text-body-secondary">{[v.fromPlace && t(`places.${v.fromPlace}`, { defaultValue: v.fromPlace }), v.depart].filter(Boolean).join(' · ')}</span>
        <Badge bg={taken > v.seats ? 'danger' : taken === v.seats ? 'success' : 'light'} text={taken < v.seats ? 'dark' : undefined} className="ms-auto border">{taken}/{v.seats}</Badge>
      </div>
      {/* Drawn from above, front on the left. */}
      <div className={`vehicle ${car ? 'vehicle-car' : 'vehicle-van'}`}>
        <span className="wheel wheel-fl" /><span className="wheel wheel-fr" /><span className="wheel wheel-rl" /><span className="wheel wheel-rr" />
        <div className="vehicle-front"><span className="mirror mirror-l" /><span className="mirror mirror-r" /><span className="windscreen" /></div>
        <div className="vehicle-cabin">
          {seatColumns(v.seats).map((col, c) => (
            <div key={c} className={`seat-col${c === 0 ? ' seat-col-front' : ''}${col.length === 2 && c > 0 ? ' seat-col-aisle' : ''}`}>
              {col.map((i) => {
                const p = v.slots[i] ?? null;
                const driver = i === 0;
                const label = driver ? t('m.seatDriverOf', { vehicle: title }) : t('m.seatFreeOf', { n: i, vehicle: title });
                return (
                  <div key={i} className={`seat${driver ? ' seat-driver' : ''}${!p && picked ? ' seat-target' : ''}`}
                    onDragOver={p ? undefined : allowDrop} onDrop={p ? undefined : dropTo(i)}>
                    {driver && <span className="steering" aria-hidden="true" />}
                    {p ? chip(p, car && driver) : (
                      <button type="button" className="seat-free" disabled={!picked} aria-label={label} title={label} onClick={() => onSeat(i)}>
                        {driver ? t('m.seatDriver') : t('m.seatFree')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="vehicle-rear"><span className="rear-window" /></div>
      </div>
      {v.extra.length > 0 && (
        <div className="mt-2 small">
          <Badge bg="danger" className="me-2">{t('m.seatOver')}</Badge>
          <span className="d-inline-flex flex-wrap gap-1 align-middle">{v.extra.map((p) => chip(p))}</span>
        </div>
      )}
    </div>
  );
}
