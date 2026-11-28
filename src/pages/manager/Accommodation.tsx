import { useState } from 'react';
import { Badge, Card, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { Room } from '../../../shared/types';
import { useAttendees, useBedHolds, useBeds, usePeople, useRoomSleep, useTrip } from '../../api/hooks';
import { RoomSleepMark } from '../../components/RoomSleepMark';
import { FLOOR_PLANS } from '../questionnaire/housePlans';

/**
 * Accommodation: who sleeps where. Per floor, the plan with each room coloured by how full it is, beside the rooms
 * with every bed: who sleeps in it, a bed held for a wished roommate, or free. On top, the totals and who is coming
 * without a bed yet. Read-only; people pick their beds in the questionnaire.
 */
export function Accommodation() {
  const { t } = useTranslation();
  const trip = useTrip();
  const beds = useBeds();
  const holds = useBedHolds();
  const sleep = useRoomSleep();
  const people = usePeople();
  const attendees = useAttendees();
  const [focus, setFocus] = useState<string | null>(null);
  if (!trip.data || !beds.data || !holds.data) return null;
  const rooms = trip.data.rooms;
  const nameOf = (id: string) => people.data?.[id] ?? '?';
  const taken = new Map(beds.data.map((b) => [`${b.roomId}/${b.bedIndex}`, b.person]));
  const held = new Map(holds.data.map((h) => [`${h.roomId}/${h.bedIndex}`, h]));
  const size = (r: Room) => r.beds + r.extraBeds;
  const used = (r: Room) => beds.data!.filter((b) => b.roomId === r.id).length;
  const totalBeds = rooms.reduce((n, r) => n + size(r), 0);
  const withoutBed = (attendees.data ?? []).filter((a) => a.going === 'yes' && !a.room);
  const floorOrder = (f: string) => (f === 'ground' ? 0 : 1);
  const groups = [...new Set([...rooms]
    .sort((a, b) => a.building.localeCompare(b.building) || floorOrder(a.floor) - floorOrder(b.floor))
    .map((r) => `${r.building}|${r.floor}`))];
  const pick = (id: string) => {
    setFocus(id);
    document.getElementById(`acc-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <Stack gap={3}>
      <div className="d-flex align-items-baseline gap-3 flex-wrap mb-2">
        <h1 className="h3 mb-0 me-auto">{t('m.nav.accommodation')}</h1>
        <span>{t('m.accSummary', { taken: beds.data.length, total: totalBeds, held: holds.data.length })}</span>
      </div>
      {withoutBed.length > 0 && (
        <Card body className="py-2">
          <span className="fw-semibold">{t('m.accWithoutBed', { count: withoutBed.length })}:</span>{' '}
          {withoutBed.map((a) => a.name).join(', ')}
        </Card>
      )}
      {groups.map((g) => {
        const [building, floor] = g.split('|') as [string, string];
        const floorName = t(`floors.${floor}`, { defaultValue: floor });
        const plan = FLOOR_PLANS[g];
        const here = rooms.filter((r) => r.building === building && r.floor === floor).sort((a, b) => a.name.localeCompare(b.name));
        return (
          <Card key={g}>
            <Card.Header className="act-head">
              <h2 className="h6 mb-0 fw-bold">{building} · {floorName}</h2>
              <span className="small">{t('m.accFloor', { taken: here.reduce((n, r) => n + used(r), 0), total: here.reduce((n, r) => n + size(r), 0) })}</span>
            </Card.Header>
            <Card.Body>
              <div className="floor">
                {plan && (
                  <div className="floor-plan" style={{ aspectRatio: `${plan.width} / ${plan.height}` }}>
                    <img src={plan.src} alt={t('q.planAlt', { building, floor: floorName })} />
                    {Object.entries(plan.areas).map(([id, [x, y, w, h]]) => {
                      const r = rooms.find((rr) => rr.id === id);
                      if (!r) return null;
                      const n = used(r);
                      const state = n >= size(r) ? 'full' : n > 0 ? 'part' : r.ladiesOnly ? 'ladies' : 'free';
                      return (
                        <button key={id} type="button" className={`plan-room plan-${state} ${focus === id ? 'plan-focus' : ''}`}
                          style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
                          aria-label={`${r.name}: ${t('m.accRoomTaken', { taken: n, total: size(r) })}`} onClick={() => pick(id)}>
                          <span>{r.name}<small>{n}/{size(r)}</small></span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="room-grid">
                  {here.map((r) => (
                    <div key={r.id} id={`acc-${r.id}`} className={`room-card ${r.ladiesOnly ? 'room-ladies' : ''} ${focus === r.id ? 'room-focus' : ''}`}>
                      <div className="d-flex flex-wrap column-gap-2 justify-content-between align-items-baseline">
                        <span className="fw-semibold">{r.name}</span>
                        <Badge bg={used(r) >= size(r) ? 'success' : 'light'} text={used(r) >= size(r) ? undefined : 'dark'} className="border">{used(r)}/{size(r)}</Badge>
                      </div>
                      {r.ladiesOnly && <div className="small">{t('q.ladiesOnly')}</div>}
                      <div className="mt-1"><RoomSleepMark sleep={sleep.data?.[r.id]} /></div>
                      <ol className="acc-beds">
                        {Array.from({ length: size(r) }, (_, i) => {
                          const who = taken.get(`${r.id}/${i}`);
                          const hold = who ? undefined : held.get(`${r.id}/${i}`);
                          return (
                            <li key={i} className={who ? 'acc-taken' : hold ? 'acc-held' : 'acc-free'}>
                              {who ? nameOf(who) : hold ? t('trip.heldFor', { name: nameOf(hold.forPerson) }) : t('q.bedFree')}
                              {i >= r.beds && <span className="small text-body-secondary"> · {t('q.bedExtra')}</span>}
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  ))}
                </div>
              </div>
            </Card.Body>
          </Card>
        );
      })}
    </Stack>
  );
}
