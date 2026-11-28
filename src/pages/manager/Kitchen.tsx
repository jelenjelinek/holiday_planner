import { Badge, Button, Card, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { helpPlaces, isEverybodyMeal, menuNeedsSync } from '../../../shared/constants';
import { recipeOf } from '../../../shared/schema';
import type { KitchenSlot } from '../../../shared/types';
import { useKitchen, usePeople } from '../../api/hooks';
import { downloadXlsx } from '../../lib/xlsx';

export function Kitchen() {
  const { t } = useTranslation();
  const k = useKitchen();
  const people = usePeople();
  if (!k.data) return null;
  const slots = k.data.slots;
  // People by name as everyone sees them (nickname, else the invite-list name), the email only as a last resort.
  const nameOf = (e: string) => people.data?.[e] ?? e.split('@')[0]!;
  const names = (emails: string[]) => emails.map(nameOf).join(', ');
  const days = [...new Set(slots.map((s) => s.day))];
  // The export matches the page: meal without time or planned dish, the chef's menu, and people by name.
  const exportShifts = () =>
    downloadXlsx('kitchen-shifts.xlsx', [t('m.meal'), t('m.menu'), t('m.chef'), t('m.cooks'), t('m.cleaners')],
      slots.map((s) => {
        const all = isEverybodyMeal(s);
        return [`${t(`days.${s.day}`)} · ${t(`slots.${s.slot}`, { defaultValue: s.slot })}`, s.menu ?? '', names(s.chef),
          all ? t('q.everybody') : names(s.cooks), all ? t('q.everybody') : names(s.cleaners)];
      }));
  return (
    <Stack gap={3}>
      <div className="d-flex align-items-center mb-2">
        <h1 className="h3 mb-0 me-auto">{t('m.nav.kitchen')}</h1>
        <Button onClick={() => void exportShifts()}>{t('m.export')}</Button>
      </div>
      <Card>
        {/* Days in alternating light grey bands, like the questionnaire's shift table. */}
        <Table className="mb-0 mgr-table kitchen-table">
          <colgroup><col /><col /><col style={{ width: 200 }} /><col style={{ width: 170 }} /><col style={{ width: 110 }} /><col style={{ width: 110 }} /></colgroup>
          {/* The first column (day and meal) has no visible heading. */}
          <thead><tr><th><span className="visually-hidden">{t('m.meal')}</span></th><th>{t('m.shopMenu')}</th><th>{t('m.recipe')}</th><th>{t('m.chef')}</th><th>{t('m.cooks')}</th><th>{t('m.cleaners')}</th></tr></thead>
          <tbody>
            {slots.map((s) => (
              <tr key={s.id} className={[days.indexOf(s.day) % 2 === 1 ? 'kitchen-day-alt' : '', slots.find((x) => x.day === s.day) === s ? 'kitchen-day-start' : ''].filter(Boolean).join(' ') || undefined}>
                <td className="fw-semibold">{t(`days.${s.day}`)} · {t(`slots.${s.slot}`, { defaultValue: s.slot })}</td>
                {/* Only the chef's menu, once written (the template's planned dish is not shown). */}
                <td className="kitchen-menu">{s.menu || '—'}{s.menu && menuNeedsSync(s) && <Badge bg="warning" className="ms-2">{t('m.menuChanged')}</Badge>}</td>
                <td><RecipeCell slot={s} /></td>
                <td>{names(s.chef) || '—'}</td>
                {/* Like the questionnaire's "Help 2/3": the cooking crew (chef included) against what the meal needs. */}
                <td>{isEverybodyMeal(s) ? t('q.everybody') : <span title={names(s.cooks) || undefined}>{s.cooks.length}/{helpPlaces(s)}</span>}</td>
                <td>{isEverybodyMeal(s) ? t('q.everybody') : <span title={names(s.cleaners) || undefined}>{s.cleaners.length}/{s.needClean}</span>}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      {k.data.missing.length > 0 && (
        <Card body>
          <h2 className="h5">{t('m.missingShifts')}</h2>
          {k.data.missing.map((m) => <div key={m.email}>{nameOf(m.email)} {m.needs.map((n) => <Badge key={n} bg="warning" className="ms-1">{t(n === 'cook' ? 'm.needCook' : 'm.needClean')}</Badge>)}</div>)}
        </Card>
      )}
    </Stack>
  );
}

/** The chef's recipe, read only: a link opens in a new tab; a typed recipe unfolds with its servings. */
function RecipeCell({ slot }: { slot: KitchenSlot }) {
  const { t } = useTranslation();
  const r = recipeOf(slot);
  if (!r) return <>—</>;
  if (r.kind === 'link') {
    return <a href={r.url} target="_blank" rel="noopener noreferrer" title={r.url}>{t('m.recipeOpen')} ({new URL(r.url).hostname})</a>;
  }
  return (
    <details>
      <summary>{t('m.recipeServes', { count: r.servings })}</summary>
      <div className="small mt-1" style={{ whiteSpace: 'pre-wrap' }}>{r.text}</div>
    </details>
  );
}
