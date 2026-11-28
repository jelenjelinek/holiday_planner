import { useState } from 'react';
import { Alert, Badge, Button, Card, Modal, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { Room } from '../../../shared/types';
import { ApiError } from '../../api/apiError';
import { useAttendees, useBedHolds, useBeds, useManagerSetBed, usePeople, useRoomSleep, useTrip } from '../../api/hooks';
import { errorText } from '../../lib/errors';
import { RoomSleepMark } from '../../components/RoomSleepMark';
import { FLOOR_PLANS } from '../questionnaire/housePlans';

/**
 * Accommodation: who sleeps where. Per floor, the plan with each room coloured by how full it is, beside the rooms
 * with every bed: who sleeps in it, a bed held for a wished roommate, or free. On top, the totals and who is coming
 * without a bed yet. People pick their beds in the questionnaire; the organisers can move them here, like the seats on
 * Transport: clicking someone's name takes them out of their bed into the waiting room above the rooms; picking
 * someone there and clicking "free" in a room puts them in that bed. A bed held for a wished roommate can be given
 * away; a snorer among non-snorers (or the other way round) needs a confirmation. Ladies-only rooms are the ladies'
 * own: nobody is moved in or out of them here.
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
  const place = useManagerSetBed();
  // The person in the waiting room being placed: a person id (just taken out of a bed) or an email, with their name
  // (display names are unique, so the name also finds them in the waiting list).
  const [picked, setPicked] = useState<{ person: string; name: string } | null>(null);
  // A placement waiting for "Place anyway" (it mixes snorers and non-snorers).
  const [confirm, setConfirm] = useState<{ person: string; bed: { roomId: string; bedIndex: number } } | null>(null);
  if (!trip.data || !beds.data || !holds.data) return null;
  const send = (person: string, bed: { roomId: string; bedIndex: number } | null, confirmed = false, done?: () => void) => {
    place.mutate({ person, bed, confirm: confirmed || undefined }, {
      onSuccess: () => { setConfirm(null); if (done) done(); else setPicked(null); },
      onError: (e) => { if (bed && e instanceof ApiError && e.code === 'snore_override') setConfirm({ person, bed }); },
    });
  };
  const isPicked = (person: string, name: string) => !!picked && (picked.person === person || picked.name === name);
  // Out of the bed into the waiting room, picked there, ready for a free bed.
  const takeOut = (id: string, name: string) => send(id, null, false, () => setPicked({ person: id, name }));
  // A person as a bubble (a solid badge with the name, like elsewhere); the picked one in the dark ink.
  const bubble = (name: string, title: string, onClick: () => void, pressed?: boolean) => (
    <button type="button" className={`badge border-0 ${pressed ? 'text-bg-secondary' : 'text-bg-primary'}`} aria-pressed={pressed}
      title={title} disabled={place.isPending} onClick={onClick}>{name}</button>
  );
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
      <div className="mb-2">
        <h1 className="h3">{t('m.nav.accommodation')}</h1>
        <p className="mb-0">{t('m.accLead')}</p>
        <p className="mb-0">{t('m.accSummary', { taken: beds.data.length, total: totalBeds, held: holds.data.length })}</p>
      </div>
      {/* The waiting room: everyone coming without a bed, like the people waiting for a seat on Transport. It stays in
          view while scrolling the rooms; pick someone, then click "free" in a room. */}
      <Card body className="py-2 position-sticky top-0" style={{ zIndex: 2 }}>
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className="fw-semibold">{t('m.accWaiting', { count: withoutBed.length })}</span>
          {withoutBed.length === 0 ? <span className="small">{t('m.accWaitingNone')}</span>
            : withoutBed.map((a) => <span key={a.email}>{bubble(a.name, t('m.accPickTitle', { name: a.name }),
              () => setPicked(isPicked(a.email, a.name) ? null : { person: a.email, name: a.name }), isPicked(a.email, a.name))}</span>)}
        </div>
        {picked && <div className="small mt-1">{t('m.accPlacing', { name: picked.name })}</div>}
      </Card>
      {place.error && !(place.error instanceof ApiError && place.error.code === 'snore_override') && (
        <Alert variant="warning" className="mb-0" dismissible onClose={() => place.reset()}>{errorText(t, place.error)}</Alert>
      )}
      <Modal show={!!confirm} onHide={() => { setConfirm(null); place.reset(); }} centered>
        <Modal.Header closeButton><Modal.Title as="h2" className="h5">{t('m.accOverrideTitle')}</Modal.Title></Modal.Header>
        <Modal.Body>{t('errors.snore_override')} {t('m.accOverrideBody')}</Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => { setConfirm(null); place.reset(); }}>{t('common.cancel')}</Button>
          <Button variant="warning" disabled={place.isPending} onClick={() => confirm && send(confirm.person, confirm.bed, true)}>{t('m.accOverrideYes')}</Button>
        </Modal.Footer>
      </Modal>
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
                              {/* Outside ladies-only rooms: a name takes that person out into the waiting room; with someone picked
                                  there, "free" (or a held bed) is a button that puts them in this bed. */}
                              {who ? (r.ladiesOnly ? nameOf(who) : bubble(nameOf(who), t('m.accTakeOutTitle', { name: nameOf(who) }), () => takeOut(who, nameOf(who))))
                                : picked && !r.ladiesOnly ? (
                                  <button type="button" className="btn btn-link link-primary link-underline-opacity-0 link-underline-opacity-100-hover p-0 align-baseline"
                                    style={{ fontSize: 'inherit' }} disabled={place.isPending} aria-label={t('m.accPlaceHere', { name: picked.name })}
                                    onClick={() => send(picked.person, { roomId: r.id, bedIndex: i })}>
                                    {hold ? t('trip.heldFor', { name: nameOf(hold.forPerson) }) : t('q.bedFree')}
                                  </button>
                                ) : hold ? t('trip.heldFor', { name: nameOf(hold.forPerson) }) : t('q.bedFree')}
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
