import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Form, Stack, Table } from 'react-bootstrap';
import { shortUrl } from '../../lib/shortUrl';
import { useTranslation } from 'react-i18next';
import { SHOPPING_TEXT_MAX } from '../../../shared/schema';
import type { ChefInput, ShoppingMenu } from '../../../shared/types';
import { useSaveShoppingText, useShoppingChefs, useShoppingMenus } from '../../api/hooks';
import { errorText } from '../../lib/errors';

/**
 * Shopping. First what each chef gave during registration, meal by meal in date order, with the head count expected
 * for the meal: the managers check that every chef gave enough, and work out the amounts once registration closes.
 * Then one large text field per meal whose chef gave a recipe, where the managers write or paste its shopping list.
 * It saves when you leave the field, or with Save.
 */
export function Shopping() {
  const { t } = useTranslation();
  const chefs = useShoppingChefs();
  const menus = useShoppingMenus();
  if (!menus.data) return null;
  const dayList = [...new Set((chefs.data ?? []).map((c) => c.day))];
  const meal = (m: { day: string; slot: string }) => `${t(`days.${m.day}`)} · ${t(`slots.${m.slot}`, { defaultValue: m.slot })}`;
  return (
    <Stack gap={3}>
      <h1 className="h3 mb-0">{t('m.nav.shopping')}</h1>
      <Card>
        <Card.Header><h2 className="h6 mb-0 fw-bold">{t('m.chefsTitle')}</h2></Card.Header>
        {/* As on Kitchen: Meal ("Saturday · Dinner"), Chef, Recipe (name, link under it), then the head count, with the
            same grey and white day bands (Kitchen's table classes). */}
        <Table className="mb-0 mgr-table align-middle chefs-table kitchen-table">
          <colgroup><col style={{ width: 190 }} /><col style={{ width: 170 }} /><col /><col style={{ width: 120 }} /></colgroup>
          <thead><tr><th>{t('m.meal')}</th><th>{t('m.chef')}</th><th>{t('m.recipe')}</th><th>{t('m.chefsEaters')}</th></tr></thead>
          <tbody>
            {(chefs.data ?? []).map((c, i, all) => (
              <tr key={c.mealId} className={[dayList.indexOf(c.day) % 2 === 1 ? 'kitchen-day-alt' : '', all.findIndex((x) => x.day === c.day) === i ? 'kitchen-day-start' : ''].filter(Boolean).join(' ') || undefined}>
                <td className="fw-semibold">{meal(c)}</td>
                <td>{c.chef ?? <span className="text-body-secondary">{t('m.chefsNoChef')}</span>}</td>
                <td><ChefRecipe c={c} /></td>
                <td>{t('m.chefsPeople', { count: c.eaters })}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      {menus.data.length === 0 && <Card body>{t('m.shopNoMenus')}</Card>}
      {menus.data.map((m) => (
        <Card key={m.mealId}>
          <Card.Header className="shopping-head">
            <h2 className="h6 mb-0 fw-bold">{m.menu}</h2>
            <span className="small text-body-secondary">
              {meal(m)}{m.chef && <> · {t('m.shopChef', { name: m.chef })}</>} · {t('m.chefsPeople', { count: m.eaters })}
            </span>
          </Card.Header>
          <Card.Body><ShoppingText menu={m} /></Card.Body>
        </Card>
      ))}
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

/** A meal's shopping list as free text: saves when the field is left, or with Save, when something changed. */
function ShoppingText({ menu }: { menu: ShoppingMenu }) {
  const { t } = useTranslation();
  const save = useSaveShoppingText();
  const [text, setText] = useState(menu.text);
  useEffect(() => setText(menu.text), [menu.text]);
  const changed = text.trimEnd() !== menu.text || menu.fromLines;
  const commit = () => { if (changed && !save.isPending) save.mutate({ mealId: menu.mealId, text }); };
  const id = `shop-${menu.mealId}`;
  return (
    <Form.Group controlId={id}>
      <Form.Label className="visually-hidden">{t('m.shopText', { menu: menu.menu })}</Form.Label>
      {menu.fromLines && <Alert variant="info" className="py-2 small">{t('m.shopFromLines')}</Alert>}
      <Form.Control as="textarea" rows={10} maxLength={SHOPPING_TEXT_MAX} value={text} placeholder={t('m.shopTextPlaceholder')}
        onChange={(e) => setText(e.target.value)} onBlur={commit} />
      <div className="d-flex align-items-center gap-3 mt-2">
        <Button size="sm" variant="primary" disabled={!changed || save.isPending} onClick={commit}>{t('m.shopSave')}</Button>
        {!changed && save.isSuccess && <span className="small">{t('q.saved')}</span>}
        <span className="small text-body-secondary ms-auto">{t('m.shopCount', { count: text.length, max: SHOPPING_TEXT_MAX })}</span>
      </div>
      {save.error && <Alert variant="warning" className="mt-2 mb-0">{errorText(t, save.error)}</Alert>}
    </Form.Group>
  );
}
