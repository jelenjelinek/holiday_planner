import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Form, Modal, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { DIET_NONE, DIETS, withoutRestrictions, DRINKS, arrivalIndex, dayIndex, helpPlaces, isEverybodyMeal, type ShiftRole } from '../../../shared/constants';
import { hasRequiredShifts, mealsMissingRecipe, type ParticipantPatch } from '../../../shared/schema';
import type { Participant, People } from '../../../shared/types';
import { useKitchenCrews, useMyShifts, useSetMenu, useSetShifts } from '../../api/hooks';
import { errorText } from '../../lib/errors';
import { BlurText, toggle } from './fields';
import { RecipeEditor } from './RecipeEditor';
import { dishText } from '../../lib/seedText';

/** Why a change would withdraw a submitted registration, with the confirm dialog's text and button. */
type Withdrawal = 'shifts' | 'chef' | 'recipe';
const WITHDRAW = {
  shifts: { body: 'q.withdrawBody', yes: 'q.withdrawYes' },
  chef: { body: 'q.withdrawBodyChef', yes: 'q.withdrawYesChef' },
  recipe: { body: 'q.withdrawBodyRecipe', yes: 'q.withdrawYesRecipe' },
} as const;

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
              onChange={() => save((cur) => ({ diet: toggle(cur.diet.filter((x) => x !== DIET_NONE), d) as typeof DIETS[number][] }))} />
          ))}
          {/* "Without restrictions" is the default: ticked whenever no restriction is ticked. Ticking it clears the
              restrictions; ticking a restriction unticks it. */}
          <Form.Check id="diet-none" label={t('q.dietNone')} checked={withoutRestrictions(p.diet)}
            onChange={() => { if (!withoutRestrictions(p.diet)) save({ diet: [] }); }} />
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
      {p.going === 'yes' ? <ShiftPicker arrive={p.arrive} submitted={!!p.submittedAt} people={people} locked={locked} /> : <Alert variant="info" className="mb-0">{t('q.onlyIfGoing')}</Alert>}
    </Stack>
  );
}

function ShiftPicker({ arrive, submitted, people, locked }: { arrive: string | null; submitted: boolean; people: People; locked: boolean }) {
  const { t } = useTranslation();
  const crews = useKitchenCrews();
  const mine = useMyShifts();
  const setShifts = useSetShifts();
  const setMenu = useSetMenu();
  // After submitting, a change that breaks the rules (a required shift gone, a chef meal without its recipe) withdraws
  // the registration on the server: ask first, then say so.
  const [confirm, setConfirm] = useState<{ reason: Withdrawal; run: () => void } | null>(null);
  const [withdrawn, setWithdrawn] = useState<'shifts' | 'recipe' | null>(null);
  if (!crews.data || !mine.data) return null;
  const slots = crews.data.slots;
  const everybody = new Set(slots.filter(isEverybodyMeal).map((s) => s.id));
  // The whole-house clean-up is everybody's, so it never counts as (or is sent as) a picked shift.
  const my = mine.data.filter((s) => !everybody.has(s.mealId));
  const roleAt = (mealId: string) => my.find((s) => s.mealId === mealId)?.role;
  const cooking = my.filter((s) => s.role !== 'clean').length;
  const cleaning = my.filter((s) => s.role === 'clean').length;
  const breaks = (next: { mealId: string; role: ShiftRole }[]): Withdrawal | null =>
    !submitted ? null : !hasRequiredShifts(next) ? 'shifts' : mealsMissingRecipe(next, slots).length ? 'chef' : null;
  const choose = (mealId: string, role: ShiftRole) => {
    const rest = my.filter((s) => s.mealId !== mealId);
    const next = roleAt(mealId) === role ? rest : [...rest, { mealId, role }];
    const reason = breaks(next);
    const send = () => setShifts.mutate(next, { onSuccess: () => { if (reason) setWithdrawn(reason === 'shifts' ? 'shifts' : 'recipe'); } });
    if (reason) setConfirm({ reason, run: send });
    else send();
  };
  // Removing a recipe as a submitted chef withdraws too.
  const confirmRemoveRecipe = (remove: (done: () => void) => void) => {
    if (!submitted) return remove(() => {});
    setConfirm({ reason: 'recipe', run: () => remove(() => setWithdrawn('recipe')) });
  };
  const review = t('q.steps.review');
  const name = (e: string) => people[e] ?? e.split('@')[0];
  const days = [...new Set(slots.map((s) => s.day))];
  const error = setShifts.error ?? setMenu.error;

  return (
    <div>
      <h3 className="h5">{t('q.shifts')}</h3>
      <p className="mb-1 fw-semibold">{t('q.shiftsHint')}</p>
      <p className="mb-2">{t('q.shiftsChef')}</p>
      <div className="mb-2">
        <Badge bg={cooking && cleaning ? 'success' : 'warning'} className="me-2">{t('q.shiftsHave', { cook: cooking, clean: cleaning })}</Badge>
      </div>
      {error && <Alert variant="warning">{errorText(t, error)}</Alert>}
      {withdrawn && !submitted && <Alert variant="warning" role="status">{t(withdrawn === 'shifts' ? 'q.withdrawn' : 'q.withdrawnRecipe', { review })}</Alert>}
      <Modal show={!!confirm} onHide={() => setConfirm(null)} centered>
        <Modal.Header closeButton><Modal.Title as="h2" className="h5">{t('q.withdrawTitle')}</Modal.Title></Modal.Header>
        <Modal.Body><p className="mb-0">{confirm && t(WITHDRAW[confirm.reason].body, { review })}</p></Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setConfirm(null)}>{t('common.cancel')}</Button>
          <Button variant="danger" onClick={() => { confirm!.run(); setConfirm(null); }}>{confirm && t(WITHDRAW[confirm.reason].yes)}</Button>
        </Modal.Footer>
      </Modal>
      <Table size="sm" className="align-middle shift-table">
        <tbody>
          {slots.map((s) => {
            const mineHere = roleAt(s.id);
            const before = dayIndex(s.day) < arrivalIndex(arrive);
            // "Help" counts helpers only: one cooking place is always the chef's.
            const helpers = helpPlaces(s);
            const cookFull = s.cooks.length >= helpers && mineHere !== 'cook';
            const cleanFull = s.cleaners.length >= s.needClean && mineHere !== 'clean';
            const all = everybody.has(s.id);
            // Who is already on the crew shows on hover over the role button.
            const btn = (role: ShiftRole, disabled: boolean, label: string, who: string[]) => (
              <Button size="sm" variant={mineHere === role ? 'primary' : 'outline-primary'} disabled={locked || before || disabled || setShifts.isPending}
                title={who.length ? who.map(name).join(', ') : undefined} aria-pressed={mineHere === role} onClick={() => choose(s.id, role)}>{label}</Button>
            );
            const dayAlt = days.indexOf(s.day) % 2 === 1;
            const firstOfDay = slots.find((x) => x.day === s.day) === s;
            return (
              <tr key={s.id} className={[dayAlt ? 'shift-day-alt' : '', firstOfDay ? 'shift-day-start' : '', mineHere ? 'table-active' : ''].filter(Boolean).join(' ') || undefined}>
                <td className="day-cell">
                  <div className="fw-semibold">{t(`days.${s.day}`)} · {t(`slots.${s.slot}`, { defaultValue: s.slot })}</div>
                  {before && <div className="small"><em>{t('q.beforeArrival')}</em></div>}
                </td>
                <td className="small dish-cell">
                  {all ? dishText(t, s) : (
                    <MenuBox menu={s.menu ?? ''} canEdit={mineHere === 'chef' && !locked} saving={setMenu.isPending}
                      onSave={(menu) => setMenu.mutate({ mealId: s.id, menu })} />
                  )}
                </td>
                <td className="text-nowrap" style={{ width: 300 }}>
                  {s.needCook > 0 && <>{btn('chef', s.chef.length > 0 && mineHere !== 'chef', t('q.chef'), s.chef)}{' '}{helpers > 0 && <>{btn('cook', cookFull, `${t('q.cook')} ${s.cooks.length}/${helpers}`, s.cooks)}{' '}</>}</>}
                  {all
                    ? <span className="btn btn-sm btn-primary shift-everybody" title={t('q.everybodyTitle')}>{t('q.everybody')}</span>
                    : s.needClean > 0 && btn('clean', cleanFull, `${t('q.clean')} ${s.cleaners.length}/${s.needClean}`, s.cleaners)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {/* Chef step 1: a recipe for every meal I am the chef of. */}
      {slots.filter((s) => roleAt(s.id) === 'chef').map((s) => (
        <RecipeEditor key={s.id} slot={s} locked={locked} confirmRemove={confirmRemoveRecipe} mealName={`${t(`days.${s.day}`)} · ${t(`slots.${s.slot}`, { defaultValue: s.slot })}`} />
      ))}
    </div>
  );
}

/** The meal's menu as a text box, blank until the chef of the meal writes it; everyone else reads it. */
function MenuBox({ menu, canEdit, saving, onSave }: { menu: string; canEdit: boolean; saving: boolean; onSave: (menu: string) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState(menu);
  // Back to the saved menu whenever it changes or I stop being the chef (leaving the role clears my menu).
  useEffect(() => setText(menu), [menu, canEdit]);
  return (
    <>
      <Form.Control size="sm" value={canEdit ? text : menu} maxLength={200} readOnly={!canEdit} disabled={saving && canEdit}
        aria-label={t('q.dishLabel')} placeholder={t('q.dishPlaceholder')} title={canEdit ? undefined : t('q.dishChefOnly')}
        className={canEdit ? 'dish-box' : 'dish-box dish-box-readonly'}
        onChange={(e) => setText(e.target.value)} onBlur={() => { if (canEdit && text.trim() !== menu) onSave(text.trim()); }}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      {canEdit && <div className="small text-body-secondary mt-1 dish-note" title={t('q.dishSyncNote')}>{t('q.dishSyncNote')}</div>}
    </>
  );
}
