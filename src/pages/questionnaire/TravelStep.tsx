import { Form, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { ParticipantPatch } from '../../../shared/schema';
import type { Participant, Trip } from '../../../shared/types';
import { BlurText, Choice } from './fields';

/** Places people usually start from (template), minus the destination and transit-only points. */
const NOT_HOME = new Set(['scuol', 'landeck', 'innsbruck', 'linz', 'salzburg', 'munchen', 'chur']);

export function TravelStep({ p, trip, save }: { p: Participant; trip: Trip; save: (patch: ParticipantPatch) => void }) {
  const { t } = useTranslation();
  const homes = Object.entries(trip.places).filter(([k]) => !NOT_HOME.has(k)).sort((a, b) => a[1].name.localeCompare(b[1].name));
  const known = homes.find(([, pl]) => pl.name === p.homePlace);
  const other = p.homePlace != null && !known;
  return (
    <Stack gap={3}>
      <Form.Group controlId="home">
        <Form.Label className="fw-semibold">{t('q.home')}</Form.Label>
        <Form.Select style={{ maxWidth: 360 }} value={known ? known[0] : other ? '__other' : ''}
          onChange={(e) => {
            const v = e.target.value;
            if (v === '__other') save({ homePlace: '', homeLon: null, homeLat: null });
            else if (v) { const pl = trip.places[v]!; save({ homePlace: pl.name, homeLon: pl.lon, homeLat: pl.lat }); }
          }}>
          <option value="" disabled>—</option>
          {homes.map(([k, pl]) => <option key={k} value={k}>{pl.name}</option>)}
          <option value="__other">{t('q.homeOther')}</option>
        </Form.Select>
      </Form.Group>
      {other && <BlurText id="home-other" label={t('q.homeOther')} placeholder={t('q.homeOtherPlaceholder')} value={p.homePlace ?? ''} onSave={(v) => save({ homePlace: v })} />}

      <Choice label={t('q.travelMode')} value={p.travelMode} options={[['ride', t('q.modeRide')], ['car', t('q.modeCar')]]} onChange={(v) => save({ travelMode: v as 'ride' | 'car' })} />
      {p.travelMode === 'car' && (
        <div className="d-flex gap-4 align-items-end">
          <Form.Group controlId="seats">
            <Form.Label className="fw-semibold">{t('q.carSeats')}</Form.Label>
            <Form.Select style={{ width: 120 }} value={p.carSeats ?? 4} onChange={(e) => save({ carSeats: Number(e.target.value) })}>
              {[2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{n}</option>)}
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
