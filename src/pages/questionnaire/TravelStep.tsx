import { useLayoutEffect, useRef, useState } from 'react';
import { Form, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { ParticipantPatch } from '../../../shared/schema';
import type { Participant, People, Trip } from '../../../shared/types';
import { useMe, useMyRideMates, useSetRideMates } from '../../api/hooks';
import { MAX_CAR_SEATS } from '../../../shared/constants';
import { Choice } from './fields';
import { StartPlaceField } from './StartPlaceField';
import { WishList } from './WishList';

export function TravelStep({ p, trip, save, people, locked }: { p: Participant; trip: Trip; save: (patch: ParticipantPatch) => void; people: People; locked: boolean }) {
  const { t, i18n } = useTranslation();
  const me = useMe();
  const rideMates = useMyRideMates();
  const setRideMates = useSetRideMates();
  // A driver can take at most the car's passenger seats; someone needing a lift names up to four colleagues.
  const maxMates = p.travelMode === 'car' ? Math.max(1, (p.carSeats ?? MAX_CAR_SEATS) - 1) : 4;
  // End the roof-box line ("…for skis") where the "I drive my own car" button above it ends (depends on the language).
  const modeRef = useRef<HTMLDivElement>(null);
  const carRef = useRef<HTMLDivElement>(null);
  const [roofRight, setRoofRight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const own = modeRef.current?.querySelectorAll('.btn')[1];
    const row = carRef.current;
    if (!own || !row) return setRoofRight(null);
    const right = row.getBoundingClientRect().right - own.getBoundingClientRect().right;
    // Never over the seats dropdown: if the line would not fit, keep it in the normal flow next to the dropdown.
    const roof = row.querySelector<HTMLElement>('#roof')?.closest<HTMLElement>('.form-check');
    const select = row.querySelector<HTMLElement>('#seats');
    const fits = !roof || !select || row.getBoundingClientRect().width - right - roof.offsetWidth >= select.getBoundingClientRect().right - row.getBoundingClientRect().left + 16;
    setRoofRight(fits ? right : null);
  }, [p.travelMode, i18n.language]);
  return (
    <Stack gap={3}>
      <StartPlaceField p={p} trip={trip} save={save} />

      {/* Driving my own car means I have a licence (and I am not a van driver), so that question is skipped. */}
      <div ref={modeRef}>
        <Choice label={t('q.travelMode')} value={p.travelMode} options={[['ride', t('q.modeRide')], ['car', t('q.modeCar')]]}
          onChange={(v) => save(v === 'car' ? { travelMode: 'car', licence: true, vanDriver: false } : { travelMode: 'ride' })} />
      </div>
      {p.travelMode === 'car' && (
        <div ref={carRef} className="d-flex gap-4 align-items-end position-relative">
          <Form.Group controlId="seats">
            <Form.Label className="fw-semibold">{t('q.carSeats')}</Form.Label>
            <Form.Select style={{ width: 76 }} value={p.carSeats ?? 4} onChange={(e) => save({ carSeats: Number(e.target.value) })}>
              {/* Stored as all seats including the driver; shown as driver + passengers (5 seats = 1+4). */}
              {Array.from({ length: MAX_CAR_SEATS - 1 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{`1+${n - 1}`}</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Check type="switch" id="roof" label={t('q.roofBox')} checked={p.roofBox} onChange={(e) => save({ roofBox: e.target.checked })}
            className="mb-2" style={roofRight != null ? { position: 'absolute', right: roofRight, bottom: 0 } : undefined} />
        </div>
      )}

      {p.travelMode !== 'car' && (
        <>
          <Choice label={t('q.licence')} value={p.licence == null ? null : p.licence ? 'yes' : 'no'} options={[['yes', t('q.yes')], ['no', t('q.no')]]}
            onChange={(v) => save(v === 'yes' ? { licence: true } : { licence: false, vanDriver: false })} />
          {p.licence && (
            <Form.Check type="switch" id="van" label={t('q.vanDriver')} checked={p.vanDriver} onChange={(e) => save({ vanDriver: e.target.checked })} />
          )}
        </>
      )}

      {/* Like roommate wishes: colleagues to share the car or van with; the organisers use it on the seating plan. */}
      {p.travelMode && (
        <WishList id="ridemate" label={t(p.travelMode === 'car' ? 'q.rideMatesCar' : 'q.rideMates', { count: maxMates })} hint={t('q.rideMateHint')}
          list={rideMates.data?.emails ?? []} people={people} me={me.data?.email} locked={locked} max={maxMates}
          saving={setRideMates.isPending} error={setRideMates.error} onChange={(l) => setRideMates.mutate(l)} />
      )}
    </Stack>
  );
}
