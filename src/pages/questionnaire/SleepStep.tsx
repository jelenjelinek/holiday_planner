import { useState } from 'react';
import { Alert, Badge, Button, CloseButton, Form, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { ParticipantPatch } from '../../../shared/schema';
import type { Participant, People, Room, Trip } from '../../../shared/types';
import { useBeds, useMe, useMyRoommates, useSetBed, useSetRoommates } from '../../api/hooks';
import { errorText } from '../../lib/errors';
import { Choice } from './fields';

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

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Roommate wishes as a text box: names are suggested while typing; an exact match is stored as that colleague. */
function Roommates({ people, locked }: { people: People; locked: boolean }) {
  const { t } = useTranslation();
  const me = useMe();
  const wishes = useMyRoommates();
  const setWishes = useSetRoommates();
  const [text, setText] = useState('');
  const list = wishes.data?.emails ?? [];
  const options = Object.entries(people).filter(([e]) => e !== me.data?.email && !list.includes(e)).sort((a, b) => a[1].localeCompare(b[1]));
  const resolve = (typed: string) => {
    const n = fold(typed);
    const hits = options.filter(([e, name]) => fold(name) === n || e === n);
    return hits.length === 1 ? hits[0]![0] : typed.trim();
  };
  const add = () => {
    const v = resolve(text);
    if (!v || list.some((x) => fold(x) === fold(v))) return setText('');
    setWishes.mutate([...list, v]);
    setText('');
  };
  return (
    <Form.Group controlId="roommate">
      <Form.Label className="fw-semibold">{t('q.roommates')}</Form.Label>
      <div className="d-flex gap-2 flex-wrap mb-2">
        {list.map((e) => (
          <Badge key={e} bg="light" text="dark" className="border d-inline-flex align-items-center gap-2 py-2 px-3 fw-normal">
            {people[e] ?? e}
            <CloseButton aria-label={`${people[e] ?? e} ×`} disabled={locked} style={{ fontSize: 9 }} onClick={() => setWishes.mutate(list.filter((x) => x !== e))} />
          </Badge>
        ))}
      </div>
      {list.length < 4 && (
        <>
          <div className="d-flex gap-2" style={{ maxWidth: 420 }}>
            <Form.Control list="roommate-names" value={text} disabled={locked} placeholder={t('q.roommatePick')} maxLength={80} autoComplete="off"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
            <datalist id="roommate-names">{options.map(([e, n]) => <option key={e} value={n} />)}</datalist>
            <Button variant="outline-primary" disabled={!text.trim() || locked} onClick={add}>{t('q.addRoommate')}</Button>
          </div>
          <Form.Text>{t('q.roommateHint')}</Form.Text>
        </>
      )}
      {setWishes.error && <Alert variant="warning" className="mt-2">{errorText(t, setWishes.error)}</Alert>}
    </Form.Group>
  );
}

function HousePlan({ trip, p, people, locked }: { trip: Trip; p: Participant; people: People; locked: boolean }) {
  const { t } = useTranslation();
  const beds = useBeds();
  const wishes = useMyRoommates();
  const setBed = useSetBed();
  if (!beds.data) return null;
  const taken = new Map(beds.data.map((b) => [`${b.roomId}/${b.bedIndex}`, b.email]));
  const mine = beds.data.find((b) => b.email === p.email);
  const wishRooms = new Set(beds.data.filter((b) => wishes.data?.emails.includes(b.email)).map((b) => b.roomId));
  const floorOrder = (f: string) => (f === 'ground' ? 0 : 1);
  const groups = [...new Set([...trip.rooms]
    .sort((a, b) => a.building.localeCompare(b.building) || floorOrder(a.floor) - floorOrder(b.floor) || a.name.localeCompare(b.name))
    .map((r) => `${r.building}|${r.floor}`))];

  const room = (r: Room) => (
    <div key={r.id} className={`room-card ${wishRooms.has(r.id) ? 'room-wish' : ''} ${r.ladiesOnly ? 'room-ladies' : ''}`}>
      <div className="d-flex justify-content-between align-items-baseline">
        <span className="fw-semibold">{r.name}</span>
        {r.ladiesOnly && <span className="small">{t('q.ladiesOnly')}</span>}
      </div>
      <div className="d-flex flex-wrap gap-1 mt-2">
        {Array.from({ length: r.beds + r.extraBeds }, (_, i) => {
          const who = taken.get(`${r.id}/${i}`);
          const isMine = who === p.email;
          const blocked = (!!who && !isMine) || (r.ladiesOnly && !p.ladiesRoom);
          return (
            <button key={i} type="button" className={`bed ${isMine ? 'bed-mine' : who ? 'bed-taken' : ''} ${i >= r.beds ? 'bed-extra' : ''}`}
              disabled={locked || blocked || setBed.isPending}
              title={isMine ? t('q.bedMine') : who ? people[who] ?? who : i >= r.beds ? t('q.bedExtra') : t('q.bedFree')}
              onClick={() => setBed.mutate(isMine ? null : { roomId: r.id, bedIndex: i })}>
              {isMine ? t('q.bedMine') : who ? people[who] ?? who.split('@')[0] : i >= r.beds ? t('q.bedExtra') : t('q.bedFree')}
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
      {groups.map((g) => {
        const [building, floor] = g.split('|');
        return (
          <section key={g} className="mb-3">
            <div className="small text-uppercase fw-semibold mb-1">{building} · {t(`floors.${floor}`, { defaultValue: floor })}</div>
            <div className="room-grid">{trip.rooms.filter((r) => r.building === building && r.floor === floor).sort((a, b) => a.name.localeCompare(b.name)).map(room)}</div>
          </section>
        );
      })}
      {mine && <Button size="sm" variant="link" className="text-danger ps-0" disabled={locked} onClick={() => setBed.mutate(null)}>{t('q.leaveBed')}</Button>}
    </div>
  );
}
