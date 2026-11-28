import { useEffect, useState } from 'react';
import { Alert, Badge, CloseButton, Dropdown, Form } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { People } from '../../../shared/types';
import { useInvited } from '../../api/hooks';
import { errorText } from '../../lib/errors';
import { andList } from '../../lib/names';

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Colleagues someone would like to be with (roommates, travel companions): a searchable drop-down list of the
 * nicknames of everyone invited (the employee list), without oneself; several picks up to `max`, shown as chips.
 * Picks are stored as person ids. Names typed in by an older version stay as chips until removed. While a change is
 * saving, the list shown (and built on) is the one just sent, so quick picks do not overwrite each other.
 */
export function WishList({ id, label, hint, list, people, me, locked, max = 4, saving, error, onChange, chosenBy = [], chosenText }: {
  id: string; label: string; hint: string; list: string[]; people: People; me: string | undefined; locked: boolean; max?: number;
  /** Colleagues who picked me (person ids) and the sentence that names them first, e.g. "Eva and Tom would like to share a room with you." */
  chosenBy?: string[]; chosenText?: (names: string, count: number) => string;
  saving: boolean; error: unknown; onChange: (list: string[]) => void;
}) {
  const { t, i18n } = useTranslation();
  const invited = useInvited();
  const [search, setSearch] = useState('');
  // The list just sent, until saving is over (the save hook refetches the list before it stops saving).
  const [pending, setPending] = useState<string[] | null>(null);
  useEffect(() => { if (!saving) setPending(null); }, [saving]);
  const current = pending ?? list;
  const change = (next: string[]) => { setPending(next); onChange(next); };
  const full = current.length >= max;
  const options = (invited.data ?? [])
    .filter((p) => p !== me && !current.includes(p) && people[p])
    .map((p) => [p, people[p]!] as const)
    .filter(([, name]) => fold(name).includes(fold(search)))
    .sort((a, b) => a[1].localeCompare(b[1], i18n.language));
  const pick = (p: string) => { if (!full) change([...current, p]); setSearch(''); };

  // One row: the picker button, then the chosen colleagues beside it; the hint below with some room.
  return (
    <Form.Group controlId={id}>
      <Form.Label className="fw-semibold">{label}</Form.Label>
      {chosenBy.length > 0 && chosenText && (
        <Alert variant="info" className="py-2">{chosenText(andList(chosenBy.map((p) => people[p] ?? '?'), i18n.language), chosenBy.length)}</Alert>
      )}
      <div className="d-flex flex-wrap align-items-center gap-3">
        {!full && (
          <Dropdown autoClose="outside" onToggle={(open) => { if (!open) setSearch(''); }}>
            <Dropdown.Toggle variant="outline-primary" disabled={locked} id={`${id}-pick`}>{t('q.wishPick')}</Dropdown.Toggle>
            <Dropdown.Menu className="wish-menu" style={{ maxHeight: 320, overflowY: 'auto', minWidth: 280 }}>
              <div className="px-2 pb-2">
                <Form.Control size="sm" autoFocus value={search} placeholder={t('q.wishSearch')} aria-label={t('q.wishSearch')}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && options.length === 1) { e.preventDefault(); pick(options[0]![0]); } }} />
              </div>
              {options.length === 0 && <Dropdown.ItemText className="small text-body-secondary">{t('q.wishNone')}</Dropdown.ItemText>}
              {options.map(([p, name]) => <Dropdown.Item key={p} as="button" type="button" onClick={() => pick(p)}>{name}</Dropdown.Item>)}
            </Dropdown.Menu>
          </Dropdown>
        )}
        {/* Alphabetical by name, whatever order they were picked in. */}
        {[...current].sort((a, b) => (people[a] ?? a).localeCompare(people[b] ?? b, i18n.language)).map((e) => (
          <Badge key={e} bg="light" text="dark" className="border d-inline-flex align-items-center gap-2 py-2 px-3 fw-normal">
            {people[e] ?? e}
            <CloseButton aria-label={`${people[e] ?? e} ×`} disabled={locked || saving} style={{ fontSize: 9 }} onClick={() => change(current.filter((x) => x !== e))} />
          </Badge>
        ))}
      </div>
      {!full && <Form.Text className="d-block mt-3">{hint}</Form.Text>}
      {error != null && <Alert variant="warning" className="mt-2">{errorText(t, error)}</Alert>}
    </Form.Group>
  );
}
