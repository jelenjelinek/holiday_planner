import { Fragment, useState } from 'react';
import { Badge, Button, Card, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { helpPlaces, isEverybodyMeal, menuNeedsSync } from '../../../shared/constants';
import { recipeOf, recipeTitle } from '../../../shared/schema';
import { shortUrl } from '../../lib/shortUrl';
import { isLongRecipe } from '../../lib/recipeLength';
import type { KitchenSlot } from '../../../shared/types';
import { useKitchen, usePeople } from '../../api/hooks';

export function Kitchen() {
  const { t } = useTranslation();
  const k = useKitchen();
  const people = usePeople();
  // Meals whose long typed recipe is unfolded under their row.
  const [open, setOpen] = useState<Set<string>>(new Set());
  if (!k.data) return null;
  const toggle = (id: string) => setOpen((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const slots = k.data.slots;
  // People by the name everyone sees (person ids from the kitchen, names from /people).
  const nameOf = (id: string) => people.data?.[id] ?? '?';
  const names = (emails: string[]) => emails.map(nameOf).join(', ');
  const days = [...new Set(slots.map((s) => s.day))];
  return (
    <Stack gap={3}>
      <h1 className="h3 mb-0">{t('m.nav.kitchen')}</h1>
      <Card>
        {/* Days in alternating light grey bands, like the questionnaire's shift table. */}
        <Table className="mb-0 mgr-table kitchen-table">
          <colgroup><col style={{ width: 190 }} /><col style={{ width: 170 }} /><col /><col style={{ width: 130 }} /><col style={{ width: 130 }} /></colgroup>
          {/* Meal ("Saturday · Dinner"), Chef, Recipe (name, link under it), Help, Cleaning. */}
          <thead><tr><th>{t('m.meal')}</th><th>{t('m.chef')}</th><th>{t('m.recipe')}</th><th>{t('m.cooks')}</th><th>{t('m.cleaners')}</th></tr></thead>
          <tbody>
            {slots.map((s) => {
              const r = recipeOf(s);
              const long = r?.kind === 'text' && isLongRecipe(r.text);
              const band = days.indexOf(s.day) % 2 === 1 ? 'kitchen-day-alt' : '';
              return (
              <Fragment key={s.id}>
              <tr className={[band, slots.find((x) => x.day === s.day) === s ? 'kitchen-day-start' : ''].filter(Boolean).join(' ') || undefined}>
                <td className="fw-semibold">{t(`days.${s.day}`)} · {t(`slots.${s.slot}`, { defaultValue: s.slot })}</td>
                <td>{names(s.chef) || '—'}</td>
                {/* The chef's recipe (menu and recipe are one): its name, the link or the typed recipe; the template's dish is not shown. */}
                <td className="kitchen-menu">
                  <RecipeCell slot={s} long={long} open={open.has(s.id)} onToggle={() => toggle(s.id)} />
                  {s.menu && menuNeedsSync(s) && <Badge bg="warning" className="ms-2">{t('m.menuChanged')}</Badge>}
                </td>
                {/* Like the questionnaire's "Help 2/3": the cooking crew (chef included) against what the meal needs. */}
                {/* Like the questionnaire's "Help 2/3": places taken / places (from the trip template, view only). */}
                <td>{isEverybodyMeal(s) ? t('q.everybody') : <span title={names(s.cooks) || undefined}>{s.cooks.length} / {helpPlaces(s)}</span>}</td>
                <td>{isEverybodyMeal(s) ? t('q.everybody') : <span title={names(s.cleaners) || undefined}>{s.cleaners.length} / {s.needClean}</span>}</td>
              </tr>
              {/* A long typed recipe unfolds under its meal, as wide as the row, not squeezed into the Recipe column. */}
              {long && open.has(s.id) && (
                <tr className={band || undefined} id={`recipe-${s.id}`}>
                  <td colSpan={5} className="small" style={{ whiteSpace: 'pre-wrap' }}>{r.text}</td>
                </tr>
              )}
              </Fragment>
              );
            })}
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

/**
 * The chef's recipe, read only: its name, then the link itself (shortened, opens in a new tab), or the typed recipe:
 * a short one in place, a long one behind a button that unfolds it under the meal's row (see isLongRecipe).
 */
function RecipeCell({ slot, long, open, onToggle }: { slot: KitchenSlot; long: boolean; open: boolean; onToggle: () => void }) {
  const { t } = useTranslation();
  const r = recipeOf(slot);
  const name = recipeTitle(slot);
  if (!r) return <>{name || '—'}</>;
  return (
    <div>
      {r.name && <div className="fw-semibold">{r.name}</div>}
      {r.kind === 'link'
        ? <a href={r.url} target="_blank" rel="noopener noreferrer" title={r.url} className="small text-break">{shortUrl(r.url)}</a>
        : (
          <>
            {r.servings && <div className="small text-body-secondary">{t('m.recipeServes', { count: r.servings })}</div>}
            {long
              ? <Button size="sm" variant="link" className="p-0" aria-expanded={open} aria-controls={`recipe-${slot.id}`} onClick={onToggle}>{t(open ? 'm.recipeHide' : 'm.recipeShow')}</Button>
              : <div className="small" style={{ whiteSpace: 'pre-wrap' }}>{r.text}</div>}
          </>
        )}
    </div>
  );
}

