import { Alert, Badge, Button, Form, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { DIETS, DRINKS, dayIndex, type ShiftRole } from '../../../shared/constants';
import type { ParticipantPatch } from '../../../shared/schema';
import type { Participant, People } from '../../../shared/types';
import { useKitchenCrews, useMyShifts, useSetShifts } from '../../api/hooks';
import { errorText } from '../../lib/errors';
import { BlurText, toggle } from './fields';

type Save = (patch: ParticipantPatch | ((cur: Participant) => ParticipantPatch)) => void;

export function FoodStep({ p, save, people, locked }: { p: Participant; save: Save; people: People; locked: boolean }) {
  const { t } = useTranslation();
  return (
    <Stack gap={4}>
      <Form.Group>
        <Form.Label className="fw-semibold d-block">{t('q.diet')}</Form.Label>
        <div className="d-flex gap-3 flex-wrap">
          {DIETS.map((d) => (
            <Form.Check key={d} id={`diet-${d}`} label={t(`diets.${d}`)} checked={p.diet.includes(d)}
              onChange={() => save((cur) => ({ diet: toggle(cur.diet, d) as typeof DIETS[number][] }))} />
          ))}
        </div>
      </Form.Group>
      <BlurText id="allergy" label={t('q.allergy')} placeholder={t('q.allergyPlaceholder')} value={p.allergy} onSave={(allergy) => save({ allergy })} />
      <Form.Group>
        <Form.Label className="fw-semibold d-block">{t('q.drinks')}</Form.Label>
        <div className="d-flex gap-3 flex-wrap">
          {DRINKS.map((d) => (
            <Form.Check key={d} id={`drink-${d}`} label={t(`drinks.${d}`)} checked={p.drinks.includes(d)}
              onChange={() => save((cur) => {
                // "No beer or wine" excludes the others and the other way round.
                const next = d === 'none' ? (cur.drinks.includes('none') ? [] : ['none']) : toggle(cur.drinks.filter((x) => x !== 'none'), d);
                return { drinks: next as typeof DRINKS[number][] };
              })} />
          ))}
        </div>
      </Form.Group>
      {p.going === 'yes' ? <ShiftPicker arrive={p.arrive} people={people} locked={locked} /> : <Alert variant="info" className="mb-0">{t('q.onlyIfGoing')}</Alert>}
    </Stack>
  );
}

function ShiftPicker({ arrive, people, locked }: { arrive: string | null; people: People; locked: boolean }) {
  const { t } = useTranslation();
  const crews = useKitchenCrews();
  const mine = useMyShifts();
  const setShifts = useSetShifts();
  if (!crews.data || !mine.data) return null;
  const my = mine.data;
  const roleAt = (mealId: string) => my.find((s) => s.mealId === mealId)?.role;
  const cooking = my.filter((s) => s.role !== 'clean').length;
  const cleaning = my.filter((s) => s.role === 'clean').length;
  const choose = (mealId: string, role: ShiftRole) => {
    const rest = my.filter((s) => s.mealId !== mealId);
    setShifts.mutate(roleAt(mealId) === role ? rest : [...rest, { mealId, role }]);
  };
  const name = (e: string) => people[e] ?? e.split('@')[0];

  return (
    <div>
      <h3 className="h5">{t('q.shifts')}</h3>
      <p className="small mb-2">{t('q.shiftsHint')}</p>
      <div className="mb-2">
        <Badge bg={cooking ? 'success' : 'warning'} className="me-2">{t('q.shiftsHave', { cook: cooking, clean: cleaning })}</Badge>
      </div>
      {setShifts.error && <Alert variant="warning">{errorText(t, setShifts.error)}</Alert>}
      <Table size="sm" className="align-middle shift-table">
        <tbody>
          {crews.data.slots.map((s) => {
            const mineHere = roleAt(s.id);
            const before = dayIndex(s.day) < dayIndex(arrive ?? 'Sat');
            const cooks = s.chef.length + s.cooks.length;
            const cookFull = cooks >= s.needCook && mineHere !== 'cook' && mineHere !== 'chef';
            const cleanFull = s.cleaners.length >= s.needClean && mineHere !== 'clean';
            const btn = (role: ShiftRole, disabled: boolean, label: string) => (
              <Button size="sm" variant={mineHere === role ? 'primary' : 'outline-primary'} disabled={locked || before || disabled || setShifts.isPending}
                aria-pressed={mineHere === role} onClick={() => choose(s.id, role)}>{label}</Button>
            );
            return (
              <tr key={s.id} className={mineHere ? 'table-active' : undefined}>
                <td style={{ width: 210 }}>
                  <div className="fw-semibold">{t(`days.${s.day}`)} · {t(`slots.${s.slot}`, { defaultValue: s.slot })}</div>
                  <div className="small">{s.time}{before && <> · <em>{t('q.beforeArrival')}</em></>}</div>
                </td>
                <td className="small">{s.dish}<div className="text-body-secondary">{[...s.chef, ...s.cooks, ...s.cleaners].map(name).join(', ')}</div></td>
                <td className="text-nowrap" style={{ width: 300 }}>
                  {s.needCook > 0 && <>{btn('chef', s.chef.length > 0 && mineHere !== 'chef', t('q.chef'))}{' '}{btn('cook', cookFull, `${t('q.cook')} ${cooks}/${s.needCook}`)}{' '}</>}
                  {s.needClean > 0 && btn('clean', cleanFull, `${t('q.clean')} ${s.cleaners.length}/${s.needClean}`)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
}
