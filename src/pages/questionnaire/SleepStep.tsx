import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Form, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { ParticipantPatch } from '../../../shared/schema';
import type { Participant, People, Room, Trip } from '../../../shared/types';
import { useBedHolds, useBeds, useMe, useMyRoommates, useRoomSleep, useSetBed, useSetRoommates, useWishedBy } from '../../api/hooks';
import { fitsRoom, type RoomSleep } from '../../../shared/rooms';
import { RoomSleepMark } from '../../components/RoomSleepMark';
import { MAX_ROOMMATES } from '../../../shared/constants';
import { errorText } from '../../lib/errors';
import { FLOOR_PLANS } from './housePlans';
import { WishList } from './WishList';
import { Choice } from './fields';

export function SleepStep({ p, trip, save, people, locked }: { p: Participant; trip: Trip; save: (patch: ParticipantPatch) => void; people: People; locked: boolean }) {
  const { t } = useTranslation();
  if (p.going !== 'yes') return <Alert variant="info" className="mb-0">{t('q.onlyIfGoing')}</Alert>;
  return (
    <Stack gap={4}>
      <div className="d-flex gap-5 align-items-end flex-wrap">
        <Form.Check type="switch" id="snores" label={t('q.snores')} checked={p.snores} onChange={(e) => save({ snores: e.target.checked })} />
      </div>
      {/* Only people who answer yes can take (or be held) a bed in a ladies-only room; answering no gives such a bed up. */}
      <Choice label={t('q.ladiesRoom')} value={p.ladiesRoom == null ? null : p.ladiesRoom ? 'yes' : 'no'}
        options={[['yes', t('q.yes')], ['no', t('q.no')]]} onChange={(v) => save({ ladiesRoom: v === 'yes' })} />
      <Roommates trip={trip} people={people} locked={locked} />
      <HousePlan trip={trip} people={people} locked={locked} snores={p.snores} ladies={p.ladiesRoom === true} />
    </Stack>
  );
}

/**
 * Roommate wishes (see WishList): picked from everyone invited, stored as person ids. In a ladies-only room the list
 * still offers everyone (it does not tell who answered what), with a note on who can get a held bed there.
 */
function Roommates({ trip, people, locked }: { trip: Trip; people: People; locked: boolean }) {
  const { t } = useTranslation();
  const me = useMe();
  const wishes = useMyRoommates();
  const setWishes = useSetRoommates();
  const wishedBy = useWishedBy();
  const beds = useBeds();
  const myRoom = beds.data?.find((b) => !!me.data?.id && b.person === me.data.id)?.roomId;
  const inLadiesRoom = !!trip.rooms.find((r) => r.id === myRoom)?.ladiesOnly;
  return (
    <div>
    {inLadiesRoom && <p className="small mb-2">{t('q.ladiesHoldNote')}</p>}
    <WishList id="roommate" label={t('q.roommates')} hint={t('q.roommateHint')} list={wishes.data?.people ?? []} people={people} max={MAX_ROOMMATES}
      me={me.data?.id} locked={locked} saving={setWishes.isPending} error={setWishes.error} onChange={(l) => setWishes.mutate(l)}
      chosenBy={wishedBy.data?.roommates} chosenText={(names) => t('q.chosenRoom', { names })} />
    </div>
  );
}

/** House plan: each floor's drawing with clickable rooms, next to that floor's rooms and beds. */
function HousePlan({ trip, people, locked, snores, ladies }: { trip: Trip; people: People; locked: boolean; snores: boolean; ladies: boolean }) {
  const { t } = useTranslation();
  const beds = useBeds();
  const holds = useBedHolds();
  const sleep = useRoomSleep();
  const wishes = useMyRoommates();
  const setBed = useSetBed();
  const me = useMe();
  const myId = me.data?.id ?? '';
  const [focus, setFocus] = useState<string | null>(null);
  const [savedBy, setSavedBy] = useState<{ by: string; roomId: string } | null>(null);
  const tried = useRef(false);
  const mine = beds.data?.find((b) => b.person === myId);
  const heldForMe = holds.data?.find((h) => h.forPerson === myId);
  // A colleague who wished to room with me held a bed next to them: take it for me on arrival (I can still move).
  useEffect(() => {
    if (tried.current || locked || !beds.data || mine || !heldForMe) return;
    tried.current = true;
    setSavedBy({ by: heldForMe.byPerson, roomId: heldForMe.roomId });
    setBed.mutate({ roomId: heldForMe.roomId, bedIndex: heldForMe.bedIndex });
  }, [beds.data, mine, heldForMe, locked, setBed]);
  if (!beds.data) return null;
  const taken = new Map(beds.data.map((b) => [`${b.roomId}/${b.bedIndex}`, b.person]));
  const held = new Map((holds.data ?? []).map((h) => [`${h.roomId}/${h.bedIndex}`, h]));
  const myName = me.data?.name ?? '';
  const nameOf = (id: string) => people[id] ?? '?';
  const wishRooms = new Set(beds.data.filter((b) => wishes.data?.people.includes(b.person)).map((b) => b.roomId));
  const floorOrder = (f: string) => (f === 'ground' ? 0 : 1);
  const groups = [...new Set([...trip.rooms]
    .sort((a, b) => a.building.localeCompare(b.building) || floorOrder(a.floor) - floorOrder(b.floor) || a.name.localeCompare(b.name))
    .map((r) => `${r.building}|${r.floor}`))];

  const bedsIn = (r: Room) => r.beds + r.extraBeds;
  // Beds held for someone else are not free for me.
  const usedIn = (r: Room) => beds.data!.filter((b) => b.roomId === r.id).length + (holds.data ?? []).filter((h) => h.roomId === r.id && h.forPerson !== myId).length;
  const myRoom = mine?.roomId;
  const pickRoom = (id: string) => {
    setFocus(id);
    document.getElementById(`room-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // The room's other sleepers (without me): snorers and non-snorers sleep apart, so a room of the other kind is closed to me.
  const othersIn = (id: string): RoomSleep | undefined => {
    const s = sleep.data?.[id];
    if (!s || myRoom !== id) return s;
    return snores ? { ...s, snore: s.snore - 1 } : { ...s, quiet: s.quiet - 1 };
  };
  const room = (r: Room) => {
    // A ladies-only room is open only to people who answered yes; a room of the other snoring kind is closed too.
    const ladiesClosed = r.ladiesOnly && !ladies;
    const fits = fitsRoom(othersIn(r.id), snores) && !ladiesClosed;
    return (
    <div key={r.id} id={`room-${r.id}`}
      className={`room-card ${wishRooms.has(r.id) ? 'room-wish' : ''} ${r.ladiesOnly ? 'room-ladies' : ''} ${focus === r.id ? 'room-focus' : ''}`}>
      <div className="d-flex flex-wrap column-gap-2 justify-content-between align-items-baseline">
        <span className="fw-semibold">{r.name}</span>
        {r.ladiesOnly && <span className="small">{t('q.ladiesOnly')}</span>}
      </div>
      <div className="d-flex flex-wrap gap-1 mt-1"><RoomSleepMark sleep={sleep.data?.[r.id]} /></div>
      {!fits && <div className="small mt-1">{ladiesClosed ? t('q.ladiesRoomClosed') : t(snores ? 'q.roomNotForSnorer' : 'q.roomNotForQuiet')}</div>}
      <div className="d-flex flex-wrap gap-1 mt-2">
        {Array.from({ length: r.beds + r.extraBeds }, (_, i) => {
          const who = taken.get(`${r.id}/${i}`);
          const isMine = who === myId;
          const hold = who ? undefined : held.get(`${r.id}/${i}`);
          const forMe = hold?.forPerson === myId;
          const byMe = hold?.byPerson === myId;
          const blocked = (!!who && !isMine) || (!!hold && !forMe) || (!who && !fits);
          const cls = isMine ? 'bed-mine' : who ? 'bed-taken' : forMe || byMe ? 'bed-held' : hold ? 'bed-taken' : '';
          const label = isMine ? myName
            : who ? nameOf(who)
            : forMe ? t('q.bedHeldForYou')
            : hold ? t(byMe ? 'q.bedHeldMine' : 'q.bedHeld', { name: nameOf(hold.forPerson) })
            : i >= r.beds ? t('q.bedExtra') : t('q.bedFree');
          const title = isMine ? t('q.bedMine') : who ? nameOf(who)
            : forMe ? t('q.bedHeldForYouTitle', { name: nameOf(hold!.byPerson) })
            : hold ? t('q.bedHeldTitle', { name: nameOf(hold.forPerson), by: nameOf(hold.byPerson) })
            : !fits ? (ladiesClosed ? t('q.ladiesRoomClosed') : t(snores ? 'q.roomNotForSnorer' : 'q.roomNotForQuiet')) : label;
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
  };

  return (
    <div>
      <h3 className="h5">{t('q.bed')}</h3>
      <p className="small mb-2">{t('q.bedHint')}</p>
      {setBed.error && <Alert variant="warning">{errorText(t, setBed.error)}</Alert>}
      {savedBy && mine?.roomId === savedBy.roomId && (
        <Alert variant="info">{t('q.bedSavedForYou', { name: nameOf(savedBy.by), room: trip.rooms.find((r) => r.id === savedBy.roomId)?.name ?? '' })}</Alert>
      )}
      {(holds.data ?? []).some((h) => h.byPerson === myId) && <p className="small mb-2"><span className="bed-held-swatch" /> {t('q.bedHeldLegend')}</p>}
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
