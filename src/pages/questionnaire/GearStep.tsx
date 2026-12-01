import { Alert, Form, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { gearName } from '../../lib/seedText';
import type { ParticipantPatch } from '../../../shared/schema';
import type { Participant, People, Trip } from '../../../shared/types';
import { useMyId, useSetGear } from '../../api/hooks';
import { errorText } from '../../lib/errors';
import { BlurText, toggle } from './fields';

export function GearStep({ p, trip, save, people, locked }: { p: Participant; trip: Trip; save: (patch: ParticipantPatch) => void; people: People; locked: boolean }) {
  const { t } = useTranslation();
  const myId = useMyId();
  const setGear = useSetGear();
  const mine = trip.gear.filter((g) => !!myId && g.carrier === myId).map((g) => g.id);
  return (
    <Stack gap={4}>
      {p.going === 'yes' ? (
        <div>
          <h3 className="h5">{t('q.gear')}</h3>
          {setGear.error && <Alert variant="warning">{errorText(t, setGear.error)}</Alert>}
          <div className="d-flex gap-5 flex-wrap">
            {(['brno', 'swiss'] as const).map((src) => (
              <div key={src}>
                <div className="fw-semibold mb-2">{t(src === 'brno' ? 'q.gearBrno' : 'q.gearSwiss')}</div>
                {trip.gear.filter((g) => g.source === src).map((g) => {
                  const other = g.carrier && g.carrier !== myId;
                  return (
                    <Form.Check key={g.id} id={`gear-${g.id}`} disabled={locked || !!other || setGear.isPending} checked={mine.includes(g.id)}
                      onChange={() => setGear.mutate(toggle(mine, g.id))}
                      label={<>{gearName(t, g)}{other && <span className="small text-body-secondary"> · {t('q.gearTaken', { name: people[g.carrier!] ?? '?' })}</span>}</>} />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <Alert variant="info" className="mb-0">{t('q.onlyIfGoing')}</Alert>
      )}
      <BlurText id="gear-note" as="textarea" label={t('q.gearNote')} hint={t('q.gearNoteHint')} value={p.gearNote} onSave={(gearNote) => save({ gearNote })} />
    </Stack>
  );
}
