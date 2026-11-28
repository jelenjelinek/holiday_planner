import { Form, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { ParticipantPatch } from '../../../shared/schema';
import type { Participant, People, Trip } from '../../../shared/types';
import { useMe, useMyRideMates, useSetRideMates, useWishedBy } from '../../api/hooks';
import { MAX_CAR_SEATS } from '../../../shared/constants';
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
  const maxMates = p.travelMode === 'car' ? Math.max(1, (p.carSeats ?? MAX_CAR_SEATS) - 1) : 4;
  return (
    <Stack gap={3}>
      <StartPlaceField p={p} trip={trip} save={save} />

      {/* Driving my own car means I have a licence (and I am not a van driver), so that question is skipped. */}
      <Choice label={t('q.travelMode')} value={p.travelMode} options={[['ride', t('q.modeRide')], ['car', t('q.modeCar')]]}
        onChange={(v) => save(v === 'car' ? { travelMode: 'car', licence: true, vanDriver: false } : { travelMode: 'ride' })} />
      {p.travelMode === 'car' && (
        // The seats (wide enough that the arrow never covers "1+3") with the roof box right beside them.
        <div className="d-flex align-items-end gap-4 flex-wrap">
          <Form.Group controlId="seats">
            <Form.Label className="fw-semibold">{t('q.carSeats')}</Form.Label>
            <Form.Select style={{ width: 110 }} value={p.carSeats ?? 4} onChange={(e) => save({ carSeats: Number(e.target.value) })}>
              {/* Stored as all seats including the driver; shown as driver + passengers (5 seats = 1+4). */}
              {Array.from({ length: MAX_CAR_SEATS - 1 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{`1+${n - 1}`}</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Check type="switch" id="roof" className="mb-2" label={t('q.roofBox')} checked={p.roofBox} onChange={(e) => save({ roofBox: e.target.checked })} />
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
          list={rideMates.data?.people ?? []} people={people} me={me.data?.id} locked={locked} max={maxMates}
          saving={setRideMates.isPending} error={setRideMates.error} onChange={(l) => setRideMates.mutate(l)}
          chosenBy={wishedBy.data?.ride} chosenText={(names) => t('q.chosenRide', { names })} />
      )}
    </Stack>
  );
}
