import { Form, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { ParticipantPatch } from '../../../shared/schema';
import type { Participant, People, Trip } from '../../../shared/types';
import { useMe, useMyRideMates, useSetRideMates, useWishedBy } from '../../api/hooks';
import { MAX_CAR_SEATS, MAX_RIDEMATES } from '../../../shared/constants';
import { Choice } from './fields';
import { StartPlaceField } from './StartPlaceField';
import { WishList } from './WishList';

export function TravelStep({ p, trip, save, people, locked }: { p: Participant; trip: Trip; save: (patch: ParticipantPatch) => void; people: People; locked: boolean }) {
  const { t } = useTranslation();
  const me = useMe();
  const rideMates = useMyRideMates();
  const setRideMates = useSetRideMates();
  const wishedBy = useWishedBy();
  // A driver can take at most the car's passenger seats; someone needing a lift names up to four colleagues.
  const maxMates = p.travelMode === 'car' ? Math.max(1, (p.carSeats ?? MAX_CAR_SEATS) - 1) : MAX_RIDEMATES;
  return (
    <Stack gap={3}>
      <StartPlaceField p={p} trip={trip} save={save} />

      {/* Driving my own car means I have a licence (and I am not a van driver), so that question is skipped. */}
      <Choice label={t('q.travelMode')} value={p.travelMode} options={[['ride', t('q.modeRide')], ['car', t('q.modeCar')]]}
        onChange={(v) => save(v === 'car' ? { travelMode: 'car', licence: true, vanDriver: false } : { travelMode: 'ride' })} />
      {p.travelMode === 'car' && (
        // One group: the seats (wide enough that the arrow never covers "1+3") and the roof box right beside them, on
        // one line under the question.
        <Form.Group controlId="seats">
          <Form.Label className="fw-semibold">{t('q.carSeats')}</Form.Label>
          <div className="d-flex align-items-center gap-3 flex-wrap">
            <Form.Select style={{ width: 110 }} value={p.carSeats ?? 4} onChange={(e) => save({ carSeats: Number(e.target.value) })}>
              {/* Stored as all seats including the driver; shown as driver + passengers (5 seats = 1+4). */}
              {Array.from({ length: MAX_CAR_SEATS - 1 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{`1+${n - 1}`}</option>)}
            </Form.Select>
            <Form.Check type="switch" id="roof" className="mb-0" label={t('q.roofBox')} checked={p.roofBox} onChange={(e) => save({ roofBox: e.target.checked })} />
          </div>
        </Form.Group>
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
        <WishList id="ridemate" label={t('q.rideMates')} hint={t('q.rideMateHint', { count: maxMates })}
          list={rideMates.data?.people ?? []} people={people} me={me.data?.id} locked={locked} max={maxMates}
          saving={setRideMates.isPending} error={setRideMates.error} onChange={(l) => setRideMates.mutate(l)}
          chosenBy={wishedBy.data?.ride} chosenText={(names, count) => t('q.chosenRide', { names, count })} />
      )}
    </Stack>
  );
}
