import { useEffect, useState } from 'react';
import { Alert, Badge, Button, CloseButton, Form } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { People } from '../../../shared/types';
import { errorText } from '../../lib/errors';
import { splitNames } from '../../lib/names';

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Colleagues someone would like to be with (roommates, travel companions): a text box with names suggested while
 * typing. Several names can be typed or pasted at once, separated by commas (or semicolons, or new lines): each
 * finished name becomes a chip as soon as its comma is typed, the last one on Enter or Add. An exact
 * (accent-insensitive) match is stored as that colleague's email; anything else as typed. Names past the limit are
 * not added. While a change is saving, the list shown (and built on) is the one just sent, so names added in quick
 * succession do not overwrite each other.
 */
export function WishList({ id, label, hint, list, people, me, locked, max = 4, saving, error, onChange }: {
  id: string; label: string; hint: string; list: string[]; people: People; me: string | undefined; locked: boolean; max?: number;
  saving: boolean; error: unknown; onChange: (list: string[]) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  // The list just sent, until saving is over (the save hook refetches the list before it stops saving).
  const [pending, setPending] = useState<string[] | null>(null);
  useEffect(() => { if (!saving) setPending(null); }, [saving]);
  const current = pending ?? list;
  const change = (next: string[]) => { setPending(next); onChange(next); };
  const options = Object.entries(people).filter(([e]) => e !== me && !current.includes(e)).sort((a, b) => a[1].localeCompare(b[1]));
  const resolve = (typed: string) => {
    const n = fold(typed);
    const hits = options.filter(([e, name]) => fold(name) === n || e === n);
    return hits.length === 1 ? hits[0]![0] : typed.trim();
  };
  /** Adds the given names (skipping empty and repeated ones); returns those that did not fit. */
  const addNames = (names: string[]): string[] => {
    const next = [...current];
    const left: string[] = [];
    for (const name of names) {
      const v = resolve(name).slice(0, 80);
      if (!v || next.some((x) => fold(x) === fold(v))) continue;
      if (next.length >= max) left.push(name.trim());
      else next.push(v);
    }
    if (next.length > current.length) change(next);
    return left;
  };
  const add = () => setText(addNames(splitNames(text, true).names).join(', '));
  // A comma (or a paste with several names) turns the finished names into chips; the unfinished rest stays typed.
  const type = (value: string) => {
    const { names, rest } = splitNames(value);
    if (!names.length && rest === value.trimStart()) return setText(value);
    setText([...addNames(names), rest].filter(Boolean).join(', '));
  };
  return (
    <Form.Group controlId={id}>
      <Form.Label className="fw-semibold">{label}</Form.Label>
      <div className="d-flex gap-2 flex-wrap mb-2">
        {current.map((e) => (
          <Badge key={e} bg="light" text="dark" className="border d-inline-flex align-items-center gap-2 py-2 px-3 fw-normal">
            {people[e] ?? e}
            <CloseButton aria-label={`${people[e] ?? e} ×`} disabled={locked || saving} style={{ fontSize: 9 }} onClick={() => change(current.filter((x) => x !== e))} />
          </Badge>
        ))}
      </div>
      {current.length < max && (
        <>
          <div className="d-flex gap-2 wish-row" style={{ maxWidth: 420 }}>
            <Form.Control list={`${id}-names`} value={text} disabled={locked} placeholder={t('q.roommatePick')} maxLength={400} autoComplete="off"
              onChange={(e) => type(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
            <datalist id={`${id}-names`}>{options.map(([e, n]) => <option key={e} value={n} />)}</datalist>
            <Button variant="outline-primary" disabled={!text.trim() || locked} onClick={add}>{t('q.addRoommate')}</Button>
          </div>
          <Form.Text>{hint}</Form.Text>
        </>
      )}
      {error != null && <Alert variant="warning" className="mt-2">{errorText(t, error)}</Alert>}
    </Form.Group>
  );
}
