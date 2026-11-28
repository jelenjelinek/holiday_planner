import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Dropdown, Form, Stack, Table } from 'react-bootstrap';
import { shortUrl } from '../../lib/shortUrl';
import { useTranslation } from 'react-i18next';
import { SHOPS } from '../../../shared/constants';
import { SHOPPING_MAX_LINES } from '../../../shared/schema';
import type { ChefInput, ShoppingLine, ShoppingLineValues, ShoppingMenu } from '../../../shared/types';
import { useSaveShoppingLine, useShoppingChefs, useShoppingMenus } from '../../api/hooks';
import { errorText } from '../../lib/errors';

/**
 * Shopping. First what each chef gave during registration, meal by meal in date order, with the head count expected
 * for the meal: the managers check that every chef gave enough, and work out the amounts once registration closes.
 * Then one table per meal whose chef gave a recipe, titled with it, with 10 lines (item, quantity, unit, shop) the
 * managers fill in, and more rows on demand. A line saves when you leave it. An added row stays empty until
 * something is typed into it, so it is gone after a reload.
 */
export function Shopping() {
  const { t } = useTranslation();
  const chefs = useShoppingChefs();
  const menus = useShoppingMenus();
  const save = useSaveShoppingLine();
  // Rows asked for with "Add row", per menu (the API returns only up to the last saved line).
  const [rows, setRows] = useState<Record<string, number>>({});
  if (!menus.data) return null;
  const meal = (m: { day: string; slot: string }) => `${t(`days.${m.day}`)} · ${t(`slots.${m.slot}`, { defaultValue: m.slot })}`;
  const linesOf = (m: ShoppingMenu): ShoppingLine[] => {
    const n = Math.min(SHOPPING_MAX_LINES, Math.max(m.lines.length, rows[m.mealId] ?? 0));
    return Array.from({ length: n }, (_, line) => m.lines[line] ?? { line, item: '', qty: null, unit: '', shop: '' });
  };
  return (
    <Stack gap={3}>
      <h1 className="h3 mb-0">{t('m.nav.shopping')}</h1>
      <Card>
        <Card.Header><h2 className="h6 mb-0 fw-bold">{t('m.chefsTitle')}</h2></Card.Header>
        <Table className="mb-0 mgr-table align-middle chefs-table">
          <colgroup><col style={{ width: 110 }} /><col style={{ width: 110 }} /><col style={{ width: 150 }} /><col /><col style={{ width: 110 }} /></colgroup>
          <thead><tr><th>{t('m.chefsDay')}</th><th>{t('m.meal')}</th><th>{t('m.chef')}</th><th>{t('m.recipe')}</th><th>{t('m.chefsEaters')}</th></tr></thead>
          <tbody>
            {(chefs.data ?? []).map((c) => (
              <tr key={c.mealId}>
                <td className="fw-semibold">{t(`days.${c.day}`)}</td>
                <td>{t(`slots.${c.slot}`, { defaultValue: c.slot })}</td>
                <td>{c.chef ?? <span className="text-body-secondary">{t('m.chefsNoChef')}</span>}</td>
                <td><ChefRecipe c={c} /></td>
                <td>{t('m.chefsPeople', { count: c.eaters })}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      {save.error && <Alert variant="warning" className="mb-0" dismissible onClose={() => save.reset()}>{errorText(t, save.error)}</Alert>}
      {menus.data.length === 0 && <Card body>{t('m.shopNoMenus')}</Card>}
      {menus.data.map((m) => {
        const lines = linesOf(m);
        return (
          <Card key={m.mealId}>
            <Card.Header className="shopping-head">
              <h2 className="h6 mb-0 fw-bold">{m.menu}</h2>
              <span className="small text-body-secondary">{meal(m)}{m.chef && <> · {t('m.shopChef', { name: m.chef })}</>}</span>
            </Card.Header>
            <Table size="sm" className="mb-0 shopping-table">
              <colgroup><col /><col style={{ width: 110 }} /><col style={{ width: 110 }} /><col style={{ width: 170 }} /></colgroup>
              <thead><tr><th>{t('m.item')}</th><th>{t('m.qty')}</th><th>{t('m.unit')}</th><th>{t('m.shop')}</th></tr></thead>
              <tbody>
                {lines.map((l) => <Line key={l.line} menu={m} l={l} onSave={(v) => save.mutate({ mealId: m.mealId, line: l.line, ...v })} />)}
              </tbody>
            </Table>
            {lines.length < SHOPPING_MAX_LINES && (
              <div className="shopping-add">
                <Button variant="link" size="sm" onClick={() => setRows({ ...rows, [m.mealId]: lines.length + 1 })}>+ {t('m.shopAddRow')}</Button>
              </div>
            )}
          </Card>
        );
      })}
    </Stack>
  );
}

/** What the chef gave: the recipe's name, then its link, or the typed recipe (unfolds) with its servings; or nothing yet. */
function ChefRecipe({ c }: { c: ChefInput }) {
  const { t } = useTranslation();
  const r = c.recipe;
  if (!r && !c.name) return c.chef ? <Badge bg="warning">{t('m.chefsNoRecipe')}</Badge> : <>—</>;
  return (
    <div>
      {/* The dish's name (or an older menu without a recipe); a bare link or typed recipe shows as itself. */}
      {(r ? r.name : c.name) && <div className="fw-semibold">{r ? r.name : c.name}</div>}
      {r?.kind === 'link' && <a href={r.url} target="_blank" rel="noopener noreferrer" title={r.url} className="text-break">{shortUrl(r.url)}</a>}
      {r?.kind === 'text' && (
        <details>
          <summary>{r.servings ? t('m.recipeServes', { count: r.servings }) : t('m.recipeTyped')}</summary>
          <div className="small mt-1" style={{ whiteSpace: 'pre-wrap' }}>{r.text}</div>
        </details>
      )}
    </div>
  );
}

/** One editable line; it saves when focus leaves it (or the shop changes) and something changed. */
function Line({ menu, l, onSave }: { menu: ShoppingMenu; l: ShoppingLine; onSave: (v: ShoppingLineValues) => void }) {
  const { t } = useTranslation();
  const [v, setV] = useState({ item: l.item, qty: l.qty == null ? '' : String(l.qty), unit: l.unit, shop: l.shop });
  useEffect(() => setV({ item: l.item, qty: l.qty == null ? '' : String(l.qty), unit: l.unit, shop: l.shop }), [l.item, l.qty, l.unit, l.shop]);
  const commit = (next = v) => {
    const qty = next.qty.trim() === '' ? null : Number(next.qty.replace(',', '.'));
    const clean = { item: next.item.trim(), qty: qty != null && Number.isFinite(qty) && qty >= 0 ? qty : null, unit: next.unit.trim(), shop: next.shop };
    if (clean.item === l.item && clean.qty === l.qty && clean.unit === l.unit && clean.shop === l.shop) return;
    onSave(clean);
  };
  const label = (what: string) => t('m.shopCell', { what, n: l.line + 1, menu: menu.menu });
  return (
    <tr onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) commit(); }}>
      <td><Form.Control size="sm" className="shopping-input" maxLength={100} value={v.item} aria-label={label(t('m.item'))} onChange={(e) => setV({ ...v, item: e.target.value })} /></td>
      <td><Form.Control size="sm" className="shopping-input" inputMode="decimal" value={v.qty} aria-label={label(t('m.qty'))} onChange={(e) => setV({ ...v, qty: e.target.value })} /></td>
      <td><Form.Control size="sm" className="shopping-input" maxLength={20} value={v.unit} aria-label={label(t('m.unit'))} onChange={(e) => setV({ ...v, unit: e.target.value })} /></td>
      <td>
        {/* A small dropdown (the browser's own select list is oversized for two choices). */}
        <Dropdown className="shopping-shop" onSelect={(key) => { const next = { ...v, shop: key ?? '' }; setV(next); commit(next); }}>
          <Dropdown.Toggle size="sm" variant="light" aria-label={label(t('m.shop'))}>{v.shop || '—'}</Dropdown.Toggle>
          <Dropdown.Menu>
            {['', ...SHOPS].map((s) => <Dropdown.Item key={s || '-'} eventKey={s} active={v.shop === s}>{s || '—'}</Dropdown.Item>)}
          </Dropdown.Menu>
        </Dropdown>
      </td>
    </tr>
  );
}
