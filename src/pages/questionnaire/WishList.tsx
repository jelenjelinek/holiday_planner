import { useState } from 'react';
import { Alert, Badge, Button, CloseButton, Form } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { People } from '../../../shared/types';
import { errorText } from '../../lib/errors';

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Colleagues someone would like to be with (roommates, travel companions): a text box with names suggested while
 * typing. An exact (accent-insensitive) match is stored as that colleague's email; anything else as typed.
 */
export function WishList({ id, label, hint, list, people, me, locked, max = 4, saving, error, onChange }: {
  id: string; label: string; hint: string; list: string[]; people: People; me: string | undefined; locked: boolean; max?: number;
  saving: boolean; error: unknown; onChange: (list: string[]) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const options = Object.entries(people).filter(([e]) => e !== me && !list.includes(e)).sort((a, b) => a[1].localeCompare(b[1]));
  const resolve = (typed: string) => {
    const n = fold(typed);
    const hits = options.filter(([e, name]) => fold(name) === n || e === n);
    return hits.length === 1 ? hits[0]![0] : typed.trim();
  };
  const add = () => {
    const v = resolve(text);
    if (!v || list.some((x) => fold(x) === fold(v))) return setText('');
    onChange([...list, v]);
    setText('');
  };
  return (
    <Form.Group controlId={id}>
      <Form.Label className="fw-semibold">{label}</Form.Label>
      <div className="d-flex gap-2 flex-wrap mb-2">
        {list.map((e) => (
          <Badge key={e} bg="light" text="dark" className="border d-inline-flex align-items-center gap-2 py-2 px-3 fw-normal">
            {people[e] ?? e}
            <CloseButton aria-label={`${people[e] ?? e} ×`} disabled={locked || saving} style={{ fontSize: 9 }} onClick={() => onChange(list.filter((x) => x !== e))} />
          </Badge>
        ))}
      </div>
      {list.length < max && (
        <>
          <div className="d-flex gap-2 wish-row" style={{ maxWidth: 420 }}>
            <Form.Control list={`${id}-names`} value={text} disabled={locked} placeholder={t('q.roommatePick')} maxLength={80} autoComplete="off"
              onChange={(e) => setText(e.target.value)}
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
