import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Button, Card, Form, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { RECIPE_MAX_NAME, RECIPE_MAX_TEXT, recipeOf, recipeSchema, type Recipe } from '../../../shared/schema';
import type { KitchenSlot } from '../../../shared/types';
import { useSetRecipe } from '../../api/hooks';
import { errorText } from '../../lib/errors';
import { forgetRecipe, recalledRecipe } from '../../lib/recipeMemory';

type Kind = Recipe['kind'];

/**
 * Chef step 1: the chef of a meal names the dish and adds a link to the recipe, or types the recipe (ingredients with
 * amounts; the amounts are worked out once the head count is known). Checked with the same schema as the API. A recipe
 * lost by dropping the chef role is filled in again from this browser's memory (see lib/recipeMemory.ts).
 */
export function RecipeEditor({ slot, mealName, locked, confirmRemove }: {
  slot: KitchenSlot; mealName: string; locked: boolean;
  /** Runs the removal, after asking first when removing would withdraw the registration; `done` runs after it is saved. */
  confirmRemove: (remove: (done: () => void) => void) => void;
}) {
  const { t } = useTranslation();
  const setRecipe = useSetRecipe();
  // A link to #recipe-<meal> (the Review step's "Add it") scrolls here and puts the cursor in the first field.
  const { hash, key: locationKey } = useLocation();
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (hash !== `#recipe-${slot.id}`) return;
    first.current?.closest('.card')?.scrollIntoView({ block: 'start' });
    first.current?.focus({ preventScroll: true });
  }, [hash, locationKey, slot.id]);
  const saved = recipeOf(slot);
  // Nothing saved but remembered from before the chef role was dropped: start from that (not saved until Save).
  const [recalled, setRecalled] = useState(() => (saved || slot.menu ? null : recalledRecipe(slot.id)));
  const start = saved ?? recalled?.recipe ?? null;
  const [kind, setKind] = useState<Kind>(start?.kind ?? 'link');
  const [url, setUrl] = useState(start?.kind === 'link' ? start.url : '');
  const [text, setText] = useState(start?.kind === 'text' ? start.text : '');
  const [name, setName] = useState(saved?.name ?? slot.menu ?? recalled?.name ?? '');
  const [touched, setTouched] = useState(false);
  // Compared without an empty name, so "no name" and "" are the same.
  const key = (r: unknown) => JSON.stringify(r && typeof r === 'object' ? { ...r, name: (r as { name?: string }).name || undefined } : r);
  // Back to what is saved whenever the saved recipe changes (saved here, or by a manager).
  const savedKey = key(saved);
  useEffect(() => {
    setKind(saved?.kind ?? 'link');
    setUrl(saved?.kind === 'link' ? saved.url : '');
    setText(saved?.kind === 'text' ? saved.text : '');
    setName(saved?.name ?? slot.menu ?? '');
    setTouched(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the saved recipe changes
  }, [savedKey]);

  // Servings are no longer asked; an older typed recipe keeps the ones it has.
  const keepServings = saved?.kind === 'text' && saved.servings ? { servings: saved.servings } : {};
  const draft: unknown = kind === 'link' ? { kind, url: url.trim(), name: name.trim() } : { kind, text, ...keepServings, name: name.trim() };
  const parsed = recipeSchema.safeParse(draft);
  const valid = parsed.success && parsed.data !== null;
  const changed = key(parsed.success ? parsed.data : draft) !== savedKey;
  const urlBad = kind === 'link' && touched && !valid;
  const textBad = kind === 'text' && touched && text.trim() === '';

  const save = () => {
    setTouched(true);
    if (valid) setRecipe.mutate({ mealId: slot.id, recipe: parsed.data }, { onSuccess: () => forgetRecipe(slot.id) });
  };

  return (
    <Card body className="mt-3" id={`recipe-${slot.id}`}>
      <h4 className="h6">{t('q.recipeTitle', { meal: mealName })}</h4>
      <p className="small mb-2">{t('q.recipeHint')}</p>
      {recalled && !saved && <p className="small fw-semibold mb-2" role="status">{t('q.recipeRecalled')}</p>}
      <fieldset disabled={locked || setRecipe.isPending}>
        <Stack gap={2}>
          <Form.Group controlId={`recipe-${slot.id}-name`}>
            <Form.Label className="small fw-semibold mb-1">{t('q.recipeName')}</Form.Label>
            <Form.Control ref={first} maxLength={RECIPE_MAX_NAME} placeholder={t('q.recipeNamePlaceholder')} value={name} onChange={(e) => setName(e.target.value)} />
          </Form.Group>
          <div>
            {(['link', 'text'] as const).map((k) => (
              <Form.Check key={k} inline type="radio" id={`recipe-${slot.id}-${k}`} name={`recipe-${slot.id}`} checked={kind === k}
                label={t(k === 'link' ? 'q.recipeLink' : 'q.recipeWrite')} onChange={() => { setKind(k); setTouched(false); }} />
            ))}
          </div>
          {kind === 'link' ? (
            <Form.Group controlId={`recipe-${slot.id}-url`}>
              <Form.Label className="small fw-semibold mb-1">{t('q.recipeUrl')}</Form.Label>
              <Form.Control type="text" inputMode="url" autoComplete="url" placeholder={t('q.recipeUrlPlaceholder')} aria-label={t('q.recipeUrl')} maxLength={500} value={url} isInvalid={urlBad}
                onChange={(e) => setUrl(e.target.value)} onBlur={() => url.trim() && setTouched(true)} />
              <Form.Control.Feedback type="invalid">{t('q.recipeUrlInvalid')}</Form.Control.Feedback>
            </Form.Group>
          ) : (
            <>
              <Form.Group controlId={`recipe-${slot.id}-text`}>
                <Form.Label className="small fw-semibold mb-1">{t('q.recipeText')}</Form.Label>
                <Form.Control as="textarea" rows={6} maxLength={RECIPE_MAX_TEXT} placeholder={t('q.recipeTextPlaceholder')} value={text} isInvalid={textBad}
                  onChange={(e) => setText(e.target.value)} />
                <Form.Text>{t('q.recipeAmountsNote')}</Form.Text>
                <Form.Control.Feedback type="invalid">{t('q.recipeTextMissing')}</Form.Control.Feedback>
              </Form.Group>
            </>
          )}
          <div className="d-flex gap-2 align-items-center">
            <Button size="sm" disabled={!changed} onClick={save}>{t('q.recipeSave')}</Button>
            {(saved || recalled) && <Button size="sm" variant="outline-secondary" onClick={() => {
              if (saved) return confirmRemove((done) => setRecipe.mutate({ mealId: slot.id, recipe: null }, { onSuccess: done }));
              // Only remembered, never saved: forget it here, nothing to send.
              forgetRecipe(slot.id); setRecalled(null); setKind('link'); setUrl(''); setText(''); setName('');
            }}>{t('q.recipeRemove')}</Button>}
            <span className="small" role="status">
              {setRecipe.isError ? errorText(t, setRecipe.error) : saved && !changed ? t('q.recipeSaved') : !saved ? t('q.recipeMissing') : null}
            </span>
          </div>
        </Stack>
      </fieldset>
    </Card>
  );
}
