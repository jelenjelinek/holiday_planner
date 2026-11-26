import { useEffect, useId, useState } from 'react';
import { Form, ListGroup } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import type { ParticipantPatch } from '../../../shared/schema';
import { matchHub, startGroup, suggestHubs } from '../../../shared/startPlaces';
import type { Participant, Trip } from '../../../shared/types';
import { useStartGroups } from '../../api/hooks';
import { Hexafoil } from '../../components/sgraffito/Ornaments';
import { canGeocode, geocode, type FoundPlace } from '../../lib/geocode';

/**
 * "Where do you start from?": free text with suggestions (known start towns first, then MapTiler place search).
 * The answer is recognised and placed in a pickup group, shown right under the field.
 */
export function StartPlaceField({ p, trip, save }: { p: Participant; trip: Trip; save: (patch: ParticipantPatch) => void }) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [text, setText] = useState(p.homePlace ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [found, setFound] = useState<FoundPlace[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => setText(p.homePlace ?? ''), [p.homePlace]);

  // Place search while typing (debounced; stale requests are cancelled).
  useEffect(() => {
    if (!open || !canGeocode || text.trim().length < 2) { setFound([]); return; }
    const ctl = new AbortController();
    const timer = setTimeout(() => { geocode(text, i18n.language, ctl.signal).then(setFound).catch(() => {}); }, 250);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [text, open, i18n.language]);

  const hubs: FoundPlace[] = suggestHubs(text, trip.places).map((h) => ({ name: h.name, label: h.name, lon: h.lon, lat: h.lat }));
  const options = [...hubs, ...found.filter((f) => !hubs.some((h) => h.name === f.name))].slice(0, 6);

  const pick = (o: FoundPlace) => {
    setText(o.name); setOpen(false); setActive(-1);
    save({ homePlace: o.name, homeLon: o.lon, homeLat: o.lat });
  };

  /** Typed text without picking a suggestion: recognise a start town, else take the best place search hit. */
  const commit = async () => {
    setOpen(false);
    const q = text.trim();
    if (q === (p.homePlace ?? '')) return;
    if (!q) return save({ homePlace: null, homeLon: null, homeLat: null });
    const hub = matchHub(q, trip.places);
    if (hub) return save({ homePlace: q, homeLon: hub.lon, homeLat: hub.lat });
    setBusy(true);
    const [best] = await geocode(q, i18n.language, undefined, 1).catch(() => []);
    setBusy(false);
    save(best ? { homePlace: q, homeLon: best.lon, homeLat: best.lat } : { homePlace: q, homeLon: null, homeLat: null });
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((i) => Math.min(i + 1, options.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, -1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (open && active >= 0 && options[active]) pick(options[active]!); else void commit(); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <Form.Group controlId={id} className="start-place">
      <Form.Label className="fw-semibold">{t('q.home')}</Form.Label>
      <div className="position-relative" style={{ maxWidth: 420 }}>
        <Form.Control value={text} placeholder={t('q.homePlaceholder')} maxLength={120} autoComplete="off"
          role="combobox" aria-expanded={open && options.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-o${active}` : undefined}
          onChange={(e) => { setText(e.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)} onBlur={() => void commit()} onKeyDown={onKey} />
        {open && options.length > 0 && (
          <ListGroup id={`${id}-list`} role="listbox" className="start-place-list">
            {options.map((o, i) => (
              <ListGroup.Item key={`${o.label}-${i}`} id={`${id}-o${i}`} role="option" action active={i === active} aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
                {o.label}
              </ListGroup.Item>
            ))}
          </ListGroup>
        )}
      </div>
      <StartAnalysis p={p} trip={trip} busy={busy} />
    </Form.Group>
  );
}

/** What the app made of the answer: the pickup group, distance to its town and how many people going start there. */
function StartAnalysis({ p, trip, busy }: { p: Participant; trip: Trip; busy: boolean }) {
  const { t } = useTranslation();
  const counts = useStartGroups(`${p.homePlace ?? ''}|${p.homeLon ?? ''}`);
  const group = startGroup(p, trip.places);
  let text: string;
  if (busy) text = t('q.homeLooking');
  else if (!group) text = t('q.homeHint');
  else {
    const count = counts.data?.find((g) => g.key === group.key)?.count ?? 0;
    const people = t('q.homeGroupCount', { count });
    if (group.key.startsWith('place:') && group.lon == null) text = t('q.homeUnknown', { name: group.name });
    else if (group.key.startsWith('place:')) text = `${t('q.homeOwnGroup', { name: group.name })} · ${people}`;
    else text = `${t('q.homeGroup', { name: group.name })}${group.km ? ` · ${t('q.homeKm', { km: group.km })}` : ''} · ${people}`;
  }
  return (
    <div className="start-analysis" role="status" aria-live="polite">
      <Hexafoil size={16} filled={!!group && !busy} />
      <span>{text}</span>
    </div>
  );
}
