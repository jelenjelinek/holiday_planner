import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Form, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { ParticipantPatch } from '../../../shared/schema';
import type { Participant, People, Room, Trip } from '../../../shared/types';
import { useBedHolds, useBeds, useMe, useMyRoommates, useSetBed, useSetRoommates } from '../../api/hooks';
import { errorText } from '../../lib/errors';
import { Choice } from './fields';
import { FLOOR_PLANS } from './housePlans';
import { WishList } from './WishList';

export function SleepStep({ p, trip, save, people, locked }: { p: Participant; trip: Trip; save: (patch: ParticipantPatch) => void; people: People; locked: boolean }) {
  const { t } = useTranslation();
  if (p.going !== 'yes') return <Alert variant="info" className="mb-0">{t('q.onlyIfGoing')}</Alert>;
  return (
    <Stack gap={4}>
      <div className="d-flex gap-5 align-items-end flex-wrap">
        <Choice label={t('q.ladiesRoom')} value={p.ladiesRoom == null ? null : p.ladiesRoom ? 'yes' : 'no'} options={[['yes', t('q.yes')], ['no', t('q.no')]]}
          onChange={(v) => save({ ladiesRoom: v === 'yes' })} />
        <Form.Check type="switch" id="snores" label={t('q.snores')} checked={p.snores} onChange={(e) => save({ snores: e.target.checked })} />
      </div>
      <Roommates people={people} locked={locked} />
      <HousePlan trip={trip} p={p} people={people} locked={locked} />
    </Stack>
  );
}

/** Roommate wishes (see WishList): names suggested while typing; an exact match is stored as that colleague. */
function Roommates({ people, locked }: { people: People; locked: boolean }) {
  const { t } = useTranslation();
  const me = useMe();
  const wishes = useMyRoommates();
  const setWishes = useSetRoommates();
  return (
    <WishList id="roommate" label={t('q.roommates')} hint={t('q.roommateHint')} list={wishes.data?.emails ?? []} people={people}
      me={me.data?.email} locked={locked} saving={setWishes.isPending} error={setWishes.error} onChange={(l) => setWishes.mutate(l)} />
  );
}

/** House plan: each floor's drawing with clickable rooms, next to that floor's rooms and beds. */
function HousePlan({ trip, p, people, locked }: { trip: Trip; p: Participant; people: People; locked: boolean }) {
  const { t } = useTranslation();
  const beds = useBeds();
  const holds = useBedHolds();
  const wishes = useMyRoommates();
  const setBed = useSetBed();
  const [focus, setFocus] = useState<string | null>(null);
  const [savedBy, setSavedBy] = useState<{ by: string; roomId: string } | null>(null);
  const tried = useRef(false);
  const mine = beds.data?.find((b) => b.email === p.email);
  const heldForMe = holds.data?.find((h) => h.forEmail === p.email);
  // A colleague who wished to room with me held a bed next to them: take it for me on arrival (I can still move).
  useEffect(() => {
    if (tried.current || locked || !beds.data || mine || !heldForMe) return;
    tried.current = true;
    setSavedBy({ by: heldForMe.byEmail, roomId: heldForMe.roomId });
    setBed.mutate({ roomId: heldForMe.roomId, bedIndex: heldForMe.bedIndex });
  }, [beds.data, mine, heldForMe, locked, setBed]);
  if (!beds.data) return null;
  const taken = new Map(beds.data.map((b) => [`${b.roomId}/${b.bedIndex}`, b.email]));
  const held = new Map((holds.data ?? []).map((h) => [`${h.roomId}/${h.bedIndex}`, h]));
  const myName = people[p.email] ?? p.email.split('@')[0]!;
  const nameOf = (e: string) => people[e] ?? e.split('@')[0]!;
  const wishRooms = new Set(beds.data.filter((b) => wishes.data?.emails.includes(b.email)).map((b) => b.roomId));
  const floorOrder = (f: string) => (f === 'ground' ? 0 : 1);
  const groups = [...new Set([...trip.rooms]
    .sort((a, b) => a.building.localeCompare(b.building) || floorOrder(a.floor) - floorOrder(b.floor) || a.name.localeCompare(b.name))
    .map((r) => `${r.building}|${r.floor}`))];

  const bedsIn = (r: Room) => r.beds + r.extraBeds;
  // Beds held for someone else are not free for me.
  const usedIn = (r: Room) => beds.data!.filter((b) => b.roomId === r.id).length + (holds.data ?? []).filter((h) => h.roomId === r.id && h.forEmail !== p.email).length;
  const myRoom = mine?.roomId;
  const pickRoom = (id: string) => {
    setFocus(id);
    document.getElementById(`room-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const room = (r: Room) => (
    <div key={r.id} id={`room-${r.id}`}
      className={`room-card ${wishRooms.has(r.id) ? 'room-wish' : ''} ${r.ladiesOnly ? 'room-ladies' : ''} ${focus === r.id ? 'room-focus' : ''}`}>
      <div className="d-flex flex-wrap column-gap-2 justify-content-between align-items-baseline">
        <span className="fw-semibold">{r.name}</span>
        {r.ladiesOnly && <span className="small">{t('q.ladiesOnly')}</span>}
      </div>
      <div className="d-flex flex-wrap gap-1 mt-2">
        {Array.from({ length: r.beds + r.extraBeds }, (_, i) => {
          const who = taken.get(`${r.id}/${i}`);
          const isMine = who === p.email;
          const hold = who ? undefined : held.get(`${r.id}/${i}`);
          const forMe = hold?.forEmail === p.email;
          const byMe = hold?.byEmail === p.email;
          const blocked = (!!who && !isMine) || (!!hold && !forMe) || (r.ladiesOnly && !p.ladiesRoom);
          const cls = isMine ? 'bed-mine' : who ? 'bed-taken' : forMe || byMe ? 'bed-held' : hold ? 'bed-taken' : '';
          const label = isMine ? myName
            : who ? nameOf(who)
            : forMe ? t('q.bedHeldForYou')
            : hold ? t(byMe ? 'q.bedHeldMine' : 'q.bedHeld', { name: nameOf(hold.forEmail) })
            : i >= r.beds ? t('q.bedExtra') : t('q.bedFree');
          const title = isMine ? t('q.bedMine') : who ? nameOf(who)
            : forMe ? t('q.bedHeldForYouTitle', { name: nameOf(hold!.byEmail) })
            : hold ? t('q.bedHeldTitle', { name: nameOf(hold.forEmail), by: nameOf(hold.byEmail) }) : label;
          return (
            <button key={i} type="button" className={`bed ${cls} ${i >= r.beds ? 'bed-extra' : ''}`}
              disabled={locked || blocked || setBed.isPending} title={title}
              onClick={() => setBed.mutate(isMine ? null : { roomId: r.id, bedIndex: i })}>
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div>
      <h3 className="h5">{t('q.bed')}</h3>
      <p className="small mb-2">{t('q.bedHint')}</p>
      {setBed.error && <Alert variant="warning">{errorText(t, setBed.error)}</Alert>}
      {savedBy && mine?.roomId === savedBy.roomId && (
        <Alert variant="info">{t('q.bedSavedForYou', { name: nameOf(savedBy.by), room: trip.rooms.find((r) => r.id === savedBy.roomId)?.name ?? '' })}</Alert>
      )}
      {(holds.data ?? []).some((h) => h.byEmail === p.email) && <p className="small mb-2"><span className="bed-held-swatch" /> {t('q.bedHeldLegend')}</p>}
      {groups.map((g) => {
        const [building, floor] = g.split('|');
        const plan = FLOOR_PLANS[g];
        return (
          <section key={g} className="mb-4">
            <div className="small text-uppercase fw-semibold mb-2">{building} · {t(`floors.${floor}`, { defaultValue: floor })}</div>
            <div className="floor">
              {plan && (
                <div className="floor-plan" style={{ aspectRatio: `${plan.width} / ${plan.height}` }}>
                  <img src={plan.src} alt={t('q.planAlt', { building, floor: t(`floors.${floor}`, { defaultValue: floor }) })} />
                  {Object.entries(plan.areas).map(([id, [x, y, w, h]]) => {
                    const r = trip.rooms.find((rr) => rr.id === id);
                    if (!r) return null;
                    const free = bedsIn(r) - usedIn(r);
                    const state = myRoom === id ? 'mine' : wishRooms.has(id) ? 'wish' : free <= 0 ? 'full' : r.ladiesOnly ? 'ladies' : 'free';
                    return (
                      <button key={id} type="button" className={`plan-room plan-${state} ${focus === id ? 'plan-focus' : ''}`}
                        style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
                        aria-label={`${r.name}: ${t('q.bedsFree', { free, total: bedsIn(r) })}`} onClick={() => pickRoom(id)}>
                        <span>{r.name}<small>{free}/{bedsIn(r)}</small></span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="room-grid">{trip.rooms.filter((r) => r.building === building && r.floor === floor).sort((a, b) => a.name.localeCompare(b.name)).map(room)}</div>
            </div>
          </section>
        );
      })}
      {mine && <Button size="sm" variant="link" className="text-danger ps-0" disabled={locked} onClick={() => setBed.mutate(null)}>{t('q.leaveBed')}</Button>}
    </div>
  );
}
