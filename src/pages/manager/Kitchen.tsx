import { useEffect, useState } from 'react';
import { Alert, Badge, Card, Form, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { helpPlaces, isEverybodyMeal, menuNeedsSync } from '../../../shared/constants';
import { MAX_MEAL_PLACES, recipeOf, recipeTitle } from '../../../shared/schema';
import type { KitchenSlot } from '../../../shared/types';
import { useKitchen, usePeople, useSetMealPlaces } from '../../api/hooks';
import { errorText } from '../../lib/errors';

export function Kitchen() {
  const { t } = useTranslation();
  const k = useKitchen();
  const people = usePeople();
  const setPlaces = useSetMealPlaces();
  if (!k.data) return null;
  const slots = k.data.slots;
  // People by the name everyone sees (person ids from the kitchen, names from /people).
  const nameOf = (id: string) => people.data?.[id] ?? '?';
  const names = (emails: string[]) => emails.map(nameOf).join(', ');
  const days = [...new Set(slots.map((s) => s.day))];
  return (
    <Stack gap={3}>
      <h1 className="h3 mb-0">{t('m.nav.kitchen')}</h1>
      <p className="mb-0">{t('m.placesHint')}</p>
      {setPlaces.error && <Alert variant="warning" className="mb-0" dismissible onClose={() => setPlaces.reset()}>{errorText(t, setPlaces.error)}</Alert>}
      <Card>
        {/* Days in alternating light grey bands, like the questionnaire's shift table. */}
        <Table className="mb-0 mgr-table kitchen-table">
          <colgroup><col /><col /><col style={{ width: 170 }} /><col style={{ width: 130 }} /><col style={{ width: 130 }} /></colgroup>
          {/* The first column (day and meal) has no visible heading. */}
          <thead><tr><th><span className="visually-hidden">{t('m.meal')}</span></th><th>{t('m.recipe')}</th><th>{t('m.chef')}</th><th>{t('m.cooks')}</th><th>{t('m.cleaners')}</th></tr></thead>
          <tbody>
            {slots.map((s) => (
              <tr key={s.id} className={[days.indexOf(s.day) % 2 === 1 ? 'kitchen-day-alt' : '', slots.find((x) => x.day === s.day) === s ? 'kitchen-day-start' : ''].filter(Boolean).join(' ') || undefined}>
                <td className="fw-semibold">{t(`days.${s.day}`)} · {t(`slots.${s.slot}`, { defaultValue: s.slot })}</td>
                {/* The chef's recipe (menu and recipe are one): its name, the link or the typed recipe; the template's dish is not shown. */}
                <td className="kitchen-menu"><RecipeCell slot={s} />{s.menu && menuNeedsSync(s) && <Badge bg="warning" className="ms-2">{t('m.menuChanged')}</Badge>}</td>
                <td>{names(s.chef) || '—'}</td>
                {/* Like the questionnaire's "Help 2/3": the cooking crew (chef included) against what the meal needs. */}
                {/* Like the questionnaire's "Help 2/3": taken / places; a manager changes the places (never below taken). */}
                <td>{isEverybodyMeal(s) ? t('q.everybody') : (
                  <Places taken={s.cooks.length} places={helpPlaces(s)} who={names(s.cooks)} disabled={setPlaces.isPending}
                    label={t('m.placesHelpers', { meal: `${t(`days.${s.day}`)} · ${t(`slots.${s.slot}`, { defaultValue: s.slot })}` })}
                    onSave={(helpers) => setPlaces.mutate({ mealId: s.id, helpers })} />
                )}</td>
                <td>{isEverybodyMeal(s) ? t('q.everybody') : (
                  <Places taken={s.cleaners.length} places={s.needClean} who={names(s.cleaners)} disabled={setPlaces.isPending}
                    label={t('m.placesCleaners', { meal: `${t(`days.${s.day}`)} · ${t(`slots.${s.slot}`, { defaultValue: s.slot })}` })}
                    onSave={(cleaners) => setPlaces.mutate({ mealId: s.id, cleaners })} />
                )}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      {k.data.missing.length > 0 && (
        <Card body>
          <h2 className="h5">{t('m.missingShifts')}</h2>
          {k.data.missing.map((m) => <div key={m.person}>{nameOf(m.person)} {m.needs.map((n) => <Badge key={n} bg="warning" className="ms-1">{t(n === 'cook' ? 'm.needCook' : 'm.needClean')}</Badge>)}</div>)}
        </Card>
      )}
    </Stack>
  );
}

/** The chef's recipe, read only: its name, then a link that opens in a new tab, or the typed recipe that unfolds. */
function RecipeCell({ slot }: { slot: KitchenSlot }) {
  const { t } = useTranslation();
  const r = recipeOf(slot);
  const name = recipeTitle(slot);
  if (!r) return <>{name || '—'}</>;
  return (
    <div>
      {r.name && <div className="fw-semibold">{r.name}</div>}
      {r.kind === 'link'
        ? <a href={r.url} target="_blank" rel="noopener noreferrer" title={r.url}>{t('m.recipeOpen')} ({new URL(r.url).hostname})</a>
        : (
          <details>
            <summary>{t('m.recipeServes', { count: r.servings })}</summary>
            <div className="small mt-1" style={{ whiteSpace: 'pre-wrap' }}>{r.text}</div>
          </details>
        )}
    </div>
  );
}

/** "2 / [5]": places taken, then the number of places, which a manager can change (not below taken). */
function Places({ taken, places, who, label, disabled, onSave }: {
  taken: number; places: number; who: string; label: string; disabled: boolean; onSave: (places: number) => void;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState(String(places));
  useEffect(() => setValue(String(places)), [places]);
  const n = Number(value);
  const valid = value.trim() !== '' && Number.isInteger(n) && n >= taken && n <= MAX_MEAL_PLACES;
  const save = () => {
    if (valid && n !== places) onSave(n);
    else if (!valid) setValue(String(places));
  };
  return (
    <span className="d-inline-flex align-items-center gap-1">
      <span title={who || undefined}>{taken} /</span>
      <Form.Control size="sm" type="number" min={taken} max={MAX_MEAL_PLACES} step={1} style={{ width: 64 }} aria-label={label}
        title={t('m.placesMin', { count: taken })} value={value} isInvalid={!valid} disabled={disabled}
        onChange={(e) => setValue(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
    </span>
  );
}
