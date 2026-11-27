import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Dropdown, Form, Spinner, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { SHOPS } from '../../../shared/constants';
import { SHOPPING_MAX_LINES } from '../../../shared/schema';
import { isEmptyLine, placeSuggestions, settleDrafts } from '../../../shared/shopping';
import type { ShoppingDraft, ShoppingLine, ShoppingMenu } from '../../../shared/types';
import { suggestLines, useSaveShoppingLine, useSaveShoppingLines, useShoppingMenus, useSuggestEnabled } from '../../api/hooks';
import { errorText } from '../../lib/errors';
import { downloadXlsx } from '../../lib/xlsx';

/**
 * Shopping: one table per meal whose chef wrote a menu in the questionnaire, titled with that menu, with 10 lines
 * (item, quantity, unit, shop) the managers fill in, and more rows on demand. A line saves when you leave it; the
 * export lists filled lines. An added row stays empty until something is typed into it, so it is gone after a reload.
 *
 * "Suggest ingredients" asks Claude for the menu's ingredients. The suggested lines fill the empty rows (never a
 * filled one), tinted and not saved, until a manager keeps them (all at once) or discards them. A suggested line keeps
 * its row, and moves only if that row gets filled in the meantime (see settleDrafts). The menu's rows are locked while
 * Claude answers, so nothing typed is lost when the suggestions arrive.
 *
 * Asking again ("Improve suggestions") sends the list so far (saved and suggested lines); Claude returns an improved
 * list, which replaces the suggestions. Saved lines are never changed by it. Menus are asked independently, so several
 * (or all, with "Suggest for all menus") run at the same time.
 */
export function Shopping() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const menus = useShoppingMenus();
  const save = useSaveShoppingLine();
  const saveAll = useSaveShoppingLines();
  const enabled = useSuggestEnabled();
  // Rows asked for with "Add row", per menu (the API returns only up to the last saved line).
  const [rows, setRows] = useState<Record<string, number>>({});
  // Suggested lines not saved yet, per menu, and menus where Claude had nothing new.
  const [drafts, setDrafts] = useState<Record<string, ShoppingLine[]>>({});
  const [nothing, setNothing] = useState<Record<string, boolean>>({});
  // Menus Claude is working on, and why the last request for a menu failed.
  const [asking, setAsking] = useState<Record<string, boolean>>({});
  const [failed, setFailed] = useState<Record<string, unknown>>({});
  // When saved lines change (a save lands, someone else edits), move any suggestion that now sits on a filled row.
  useEffect(() => {
    if (!menus.data) return;
    setDrafts((d) => {
      let changed = false;
      const next = { ...d };
      for (const m of menus.data) {
        const cur = d[m.mealId];
        if (!cur) continue;
        const settled = settleDrafts(m.lines, cur, SHOPPING_MAX_LINES);
        if (JSON.stringify(settled) === JSON.stringify(cur)) continue;
        changed = true;
        if (settled.length) next[m.mealId] = settled;
        else delete next[m.mealId];
      }
      return changed ? next : d;
    });
  }, [menus.data]);
  if (!menus.data) return null;

  // The latest saved lines of a menu (the render that started a request may be older).
  const latest = (m: ShoppingMenu) => qc.getQueryData<ShoppingMenu[]>(['m', 'shoppingMenus'])?.find((x) => x.mealId === m.mealId)?.lines ?? m.lines;

  const setDraft = (mealId: string, lines: ShoppingLine[] | undefined) =>
    setDrafts((d) => { const next = { ...d }; if (lines?.length) next[mealId] = lines; else delete next[mealId]; return next; });
  const linesOf = (m: ShoppingMenu): { l: ShoppingLine; draft: boolean }[] => {
    const draft = drafts[m.mealId] ?? [];
    const n = Math.min(SHOPPING_MAX_LINES, Math.max(m.lines.length, rows[m.mealId] ?? 0, ...draft.map((d) => d.line + 1)));
    return Array.from({ length: n }, (_, line) => {
      const d = draft.find((x) => x.line === line);
      return d ? { l: d, draft: true } : { l: m.lines[line] ?? { line, item: '', qty: null, unit: '', shop: '' }, draft: false };
    });
  };
  const flag = <T,>(set: (f: (x: Record<string, T>) => Record<string, T>) => void, id: string, value: T | undefined) =>
    set((x) => { const next = { ...x }; if (value === undefined) delete next[id]; else next[id] = value; return next; });
  // Ask Claude for one menu (or to improve its list so far). The result replaces the menu's suggestions.
  const ask = async (m: ShoppingMenu) => {
    const id = m.mealId;
    if (asking[id]) return;
    const current = [...latest(m).filter((l) => !isEmptyLine(l)), ...(drafts[id] ?? [])].map(({ line: _, ...d }) => d);
    flag(setAsking, id, true);
    flag(setFailed, id, undefined);
    flag(setNothing, id, undefined);
    try {
      const res = await suggestLines(id, i18n.resolvedLanguage?.startsWith('cs') ? 'cs' : 'en', current);
      const placed = placeSuggestions(latest(m), res.lines, SHOPPING_MAX_LINES);
      setDraft(id, placed);
      if (!placed.length) flag(setNothing, id, true);
    } catch (e) {
      flag(setFailed, id, e);
    } finally {
      flag(setAsking, id, undefined);
    }
  };
  // Keep: save the (possibly edited) suggestions in one request, each on the row it is shown on (unless that row was
  // filled in the meantime: then it moves, as settleDrafts does on screen).
  const keep = (m: ShoppingMenu) => {
    const lines = settleDrafts(latest(m), drafts[m.mealId] ?? [], SHOPPING_MAX_LINES);
    if (!lines.length) return setDraft(m.mealId, undefined);
    saveAll.mutate({ mealId: m.mealId, lines }, { onSuccess: () => setDraft(m.mealId, undefined) });
  };
  // A suggested line edited by hand stays a suggestion; cleared, it is dropped.
  const editDraft = (m: ShoppingMenu, line: number, v: ShoppingDraft) =>
    setDraft(m.mealId, (drafts[m.mealId] ?? []).flatMap((d) => (d.line !== line ? [d] : isEmptyLine(v) ? [] : [{ line, ...v }])));

  const meal = (m: ShoppingMenu) => `${t(`days.${m.day}`)} · ${t(`slots.${m.slot}`, { defaultValue: m.slot })}`;
  const exportList = () =>
    downloadXlsx('shopping-list.xlsx', [t('m.shopMenu'), t('m.meal'), t('m.chef'), t('m.item'), t('m.qty'), t('m.unit'), t('m.shop')],
      menus.data.flatMap((m) => m.lines.filter((l) => l.item || l.qty != null).map((l) => [m.menu, meal(m), m.chef ?? '', l.item, l.qty ?? '', l.unit, l.shop])));
  return (
    <Stack gap={3}>
      <div className="d-flex align-items-center gap-2 mb-2">
        <h1 className="h3 mb-0 me-auto">{t('m.nav.shopping')}</h1>
        {enabled.data?.enabled && menus.data.length > 1 && (
          <Button variant="outline-primary" disabled={menus.data.every((m) => asking[m.mealId])} onClick={() => menus.data.forEach((m) => void ask(m))}>
            {t('m.shopSuggestAll')}
          </Button>
        )}
        <Button onClick={() => void exportList()}>{t('m.export')}</Button>
      </div>
      {save.error && <Alert variant="warning" className="mb-0" dismissible onClose={() => save.reset()}>{errorText(t, save.error)}</Alert>}
      {menus.data.length === 0 && <Card body>{t('m.shopNoMenus')}</Card>}
      {menus.data.map((m) => {
        const lines = linesOf(m);
        const draft = drafts[m.mealId];
        const busy = !!asking[m.mealId];
        const suggestError = failed[m.mealId] ?? null;
        const hasList = !!draft || m.lines.some((l) => !isEmptyLine(l));
        const keepError = saveAll.error && saveAll.variables?.mealId === m.mealId ? saveAll.error : null;
        return (
          <Card key={m.mealId}>
            <Card.Header className="shopping-head">
              <h2 className="h6 mb-0 fw-bold">{m.menu}</h2>
              <span className="small text-body-secondary">{meal(m)}{m.chef && <> · {t('m.shopChef', { name: m.chef })}</>}</span>
              {enabled.data?.enabled && (
                <Button size="sm" variant="outline-primary" className="ms-auto shopping-suggest" disabled={busy} onClick={() => void ask(m)}>
                  {busy ? <><Spinner size="sm" className="me-2" aria-hidden />{t('m.shopSuggesting')}</> : t(hasList ? 'm.shopImprove' : 'm.shopSuggest')}
                </Button>
              )}
            </Card.Header>
            <Table size="sm" className="mb-0 shopping-table">
              <colgroup><col /><col style={{ width: 110 }} /><col style={{ width: 110 }} /><col style={{ width: 170 }} /></colgroup>
              <thead><tr><th>{t('m.item')}</th><th>{t('m.qty')}</th><th>{t('m.unit')}</th><th>{t('m.shop')}</th></tr></thead>
              <tbody>
                {lines.map(({ l, draft: isDraft }) => (
                  <Line key={`${l.line}-${isDraft ? 'd' : 's'}`} menu={m} l={l} draft={isDraft} disabled={busy}
                    onSave={(v) => (isDraft ? editDraft(m, l.line, v) : save.mutate({ mealId: m.mealId, line: l.line, ...v }))} />
                ))}
              </tbody>
            </Table>
            {(suggestError != null || keepError || nothing[m.mealId]) && (
              <div className="shopping-note">
                {suggestError != null && <Alert variant="warning" className="mb-0" dismissible onClose={() => flag(setFailed, m.mealId, undefined)}>{errorText(t, suggestError)}</Alert>}
                {keepError && <Alert variant="warning" className="mb-0" dismissible onClose={() => saveAll.reset()}>{errorText(t, keepError)}</Alert>}
                {nothing[m.mealId] && <div className="small">{t('m.shopSuggestedNone')}</div>}
              </div>
            )}
            {draft && (
              <div className="shopping-draft">
                <span className="small me-auto">{t('m.shopSuggestedNote', { count: draft.length })}</span>
                <Button size="sm" disabled={saveAll.isPending || busy} onClick={() => keep(m)}>{t('m.shopKeep')}</Button>
                <Button size="sm" variant="outline-primary" disabled={saveAll.isPending || busy} onClick={() => setDraft(m.mealId, undefined)}>{t('m.shopDiscard')}</Button>
              </div>
            )}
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

/** One editable line; it saves when focus leaves it (or the shop changes) and something changed. */
function Line({ menu, l, draft, disabled, onSave }: { menu: ShoppingMenu; l: ShoppingLine; draft: boolean; disabled: boolean; onSave: (v: ShoppingDraft) => void }) {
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
    <tr className={draft ? 'shopping-suggested' : undefined} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) commit(); }}>
      <td><Form.Control size="sm" className="shopping-input" maxLength={100} value={v.item} disabled={disabled} aria-label={label(t('m.item'))} onChange={(e) => setV({ ...v, item: e.target.value })} /></td>
      <td><Form.Control size="sm" className="shopping-input" inputMode="decimal" value={v.qty} disabled={disabled} aria-label={label(t('m.qty'))} onChange={(e) => setV({ ...v, qty: e.target.value })} /></td>
      <td><Form.Control size="sm" className="shopping-input" maxLength={20} value={v.unit} disabled={disabled} aria-label={label(t('m.unit'))} onChange={(e) => setV({ ...v, unit: e.target.value })} /></td>
      <td>
        {/* A small dropdown (the browser's own select list is oversized for two choices). */}
        <Dropdown className="shopping-shop" onSelect={(key) => { const next = { ...v, shop: key ?? '' }; setV(next); commit(next); }}>
          <Dropdown.Toggle size="sm" variant="light" disabled={disabled} aria-label={label(t('m.shop'))}>{v.shop || '—'}</Dropdown.Toggle>
          <Dropdown.Menu>
            {['', ...SHOPS].map((s) => <Dropdown.Item key={s || '-'} eventKey={s} active={v.shop === s}>{s || '—'}</Dropdown.Item>)}
          </Dropdown.Menu>
        </Dropdown>
      </td>
    </tr>
  );
}
