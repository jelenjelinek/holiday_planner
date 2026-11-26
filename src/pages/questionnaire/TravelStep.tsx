import { Form, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { ParticipantPatch } from '../../../shared/schema';
import type { Participant, Trip } from '../../../shared/types';
import { MAX_CAR_SEATS } from '../../../shared/constants';
import { Choice } from './fields';
import { StartPlaceField } from './StartPlaceField';

export function TravelStep({ p, trip, save }: { p: Participant; trip: Trip; save: (patch: ParticipantPatch) => void }) {
  const { t } = useTranslation();
  return (
    <Stack gap={3}>
      <StartPlaceField p={p} trip={trip} save={save} />

      <Choice label={t('q.travelMode')} value={p.travelMode} options={[['ride', t('q.modeRide')], ['car', t('q.modeCar')]]} onChange={(v) => save({ travelMode: v as 'ride' | 'car' })} />
      {p.travelMode === 'car' && (
        <div className="d-flex gap-4 align-items-end">
          <Form.Group controlId="seats">
            <Form.Label className="fw-semibold">{t('q.carSeats')}</Form.Label>
            <Form.Select style={{ width: 120 }} value={p.carSeats ?? 4} onChange={(e) => save({ carSeats: Number(e.target.value) })}>
              {Array.from({ length: MAX_CAR_SEATS - 1 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{n}</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Check type="switch" id="roof" label={t('q.roofBox')} checked={p.roofBox} onChange={(e) => save({ roofBox: e.target.checked })} />
        </div>
      )}

      <Choice label={t('q.licence')} value={p.licence == null ? null : p.licence ? 'yes' : 'no'} options={[['yes', t('q.yes')], ['no', t('q.no')]]}
        onChange={(v) => save(v === 'yes' ? { licence: true } : { licence: false, vanDriver: false })} />
      {p.licence && p.travelMode !== 'car' && (
        <Form.Check type="switch" id="van" label={t('q.vanDriver')} checked={p.vanDriver} onChange={(e) => save({ vanDriver: e.target.checked })} />
      )}
    </Stack>
  );
}
