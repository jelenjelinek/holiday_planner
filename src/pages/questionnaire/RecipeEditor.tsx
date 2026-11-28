import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Button, Card, Form, Stack } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { RECIPE_MAX_NAME, RECIPE_MAX_SERVINGS, RECIPE_MAX_TEXT, recipeOf, recipeSchema, type Recipe } from '../../../shared/schema';
import type { KitchenSlot } from '../../../shared/types';
import { useSetRecipe } from '../../api/hooks';
import { errorText } from '../../lib/errors';

type Kind = Recipe['kind'];

/**
 * Chef step 1: the chef of a meal adds a recipe link, or types the recipe with the number of servings it makes.
 * Checked with the same schema as the API before saving.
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
  const [kind, setKind] = useState<Kind>(saved?.kind ?? 'link');
  const [url, setUrl] = useState(saved?.kind === 'link' ? saved.url : '');
  const [text, setText] = useState(saved?.kind === 'text' ? saved.text : '');
  const [servings, setServings] = useState(saved?.kind === 'text' ? String(saved.servings) : '');
  const [name, setName] = useState(saved?.name ?? slot.menu ?? '');
  const [touched, setTouched] = useState(false);
  // Compared without an empty name, so "no name" and "" are the same.
  const key = (r: unknown) => JSON.stringify(r && typeof r === 'object' ? { ...r, name: (r as { name?: string }).name || undefined } : r);
  // Back to what is saved whenever the saved recipe changes (saved here, or by a manager).
  const savedKey = key(saved);
  useEffect(() => {
    setKind(saved?.kind ?? 'link');
    setUrl(saved?.kind === 'link' ? saved.url : '');
    setText(saved?.kind === 'text' ? saved.text : '');
    setServings(saved?.kind === 'text' ? String(saved.servings) : '');
    setName(saved?.name ?? slot.menu ?? '');
    setTouched(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the saved recipe changes
  }, [savedKey]);

  const draft: unknown = kind === 'link' ? { kind, url: url.trim(), name: name.trim() } : { kind, text, servings: servings.trim() === '' ? NaN : Number(servings), name: name.trim() };
  const parsed = recipeSchema.safeParse(draft);
  const valid = parsed.success && parsed.data !== null;
  const changed = key(parsed.success ? parsed.data : draft) !== savedKey;
  const urlBad = kind === 'link' && touched && !valid;
  const textBad = kind === 'text' && touched && text.trim() === '';
  const n = Number(servings);
  const servingsBad = kind === 'text' && touched && !(Number.isInteger(n) && n >= 1 && n <= RECIPE_MAX_SERVINGS);

  const save = () => {
    setTouched(true);
    if (valid) setRecipe.mutate({ mealId: slot.id, recipe: parsed.data });
  };

  return (
    <Card body className="mt-3" id={`recipe-${slot.id}`}>
      <h4 className="h6">{t('q.recipeTitle', { meal: mealName })}</h4>
      <p className="small mb-2">{t('q.recipeHint')}</p>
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
              <Form.Control type="url" inputMode="url" placeholder="https://" aria-label={t('q.recipeUrl')} maxLength={500} value={url} isInvalid={urlBad}
                onChange={(e) => setUrl(e.target.value)} onBlur={() => url.trim() && setTouched(true)} />
              <Form.Control.Feedback type="invalid">{t('q.recipeUrlInvalid')}</Form.Control.Feedback>
            </Form.Group>
          ) : (
            <>
              <Form.Group controlId={`recipe-${slot.id}-text`}>
                <Form.Label className="small fw-semibold mb-1">{t('q.recipeText')}</Form.Label>
                <Form.Control as="textarea" rows={6} maxLength={RECIPE_MAX_TEXT} placeholder={t('q.recipeTextPlaceholder')} value={text} isInvalid={textBad}
                  onChange={(e) => setText(e.target.value)} />
                <Form.Control.Feedback type="invalid">{t('q.recipeTextMissing')}</Form.Control.Feedback>
              </Form.Group>
              <Form.Group controlId={`recipe-${slot.id}-servings`} style={{ maxWidth: 360 }}>
                <Form.Label className="small fw-semibold mb-1">{t('q.recipeServings')}</Form.Label>
                <Form.Control type="number" min={1} max={RECIPE_MAX_SERVINGS} step={1} inputMode="numeric" value={servings} isInvalid={servingsBad}
                  onChange={(e) => setServings(e.target.value)} onBlur={() => servings.trim() && setTouched(true)} />
                <Form.Text>{t('q.recipeServingsHint')}</Form.Text>
                <Form.Control.Feedback type="invalid">{t('q.recipeServingsInvalid', { max: RECIPE_MAX_SERVINGS })}</Form.Control.Feedback>
              </Form.Group>
            </>
          )}
          <div className="d-flex gap-2 align-items-center">
            <Button size="sm" disabled={!changed} onClick={save}>{t('q.recipeSave')}</Button>
            {saved && <Button size="sm" variant="outline-secondary" onClick={() => confirmRemove((done) => setRecipe.mutate({ mealId: slot.id, recipe: null }, { onSuccess: done }))}>{t('q.recipeRemove')}</Button>}
            <span className="small" role="status">
              {setRecipe.isError ? errorText(t, setRecipe.error) : saved && !changed ? t('q.recipeSaved') : !saved ? t('q.recipeMissing') : null}
            </span>
          </div>
        </Stack>
      </fieldset>
    </Card>
  );
}
