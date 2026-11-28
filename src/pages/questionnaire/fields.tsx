import { useEffect, useId, useState } from 'react';
import type { TFunction } from 'i18next';
import { ButtonGroup, Form, ToggleButton } from 'react-bootstrap';

/** One-choice question as a row of toggle buttons. */
export function Choice({ label, value, options, onChange }: { label: string; value: string | null; options: [string, string][]; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <Form.Group>
      <Form.Label className="fw-semibold d-block">{label}</Form.Label>
      <ButtonGroup className="choice-group">
        {options.map(([v, text]) => (
          <ToggleButton key={v} id={`${id}-${v}`} name={id} type="radio" variant="outline-primary" value={v} checked={value === v} onChange={() => onChange(v)}>
            {text}
          </ToggleButton>
        ))}
      </ButtonGroup>
    </Form.Group>
  );
}

/**
 * The step's main question on its own tinted line (docs/design.md "Grouping"): the question and a hint on the left, a
 * larger toggle on the right, above the questions that depend on it.
 */
export function LeadChoice({ label, hint, value, options, onChange }: { label: string; hint: string; value: string | null; options: [string, string][]; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <Form.Group className="q-lead" role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={`${id}-hint`}>
      <div>
        <Form.Label id={`${id}-label`} as="div">{label}</Form.Label>
        <div id={`${id}-hint`} className="q-lead-hint">{hint}</div>
      </div>
      <ButtonGroup className="choice-group choice-group-lg">
        {options.map(([v, text]) => (
          <ToggleButton key={v} id={`${id}-${v}`} name={id} type="radio" variant="outline-primary" value={v} checked={value === v} onChange={() => onChange(v)}>
            {text}
          </ToggleButton>
        ))}
      </ButtonGroup>
    </Form.Group>
  );
}

/** Text field that saves when the person leaves it (not on every keystroke). */
export function BlurText({ label, value, placeholder, onSave, as, id }: { label: string; value: string; placeholder?: string; onSave: (v: string) => void; as?: 'textarea'; id: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <Form.Group controlId={id}>
      <Form.Label className="fw-semibold">{label}</Form.Label>
      <Form.Control as={as} rows={as ? 2 : undefined} value={text} placeholder={placeholder} maxLength={as ? 300 : 200}
        onChange={(e) => setText(e.target.value)} onBlur={() => { if (text.trim() !== value) onSave(text.trim()); }} />
    </Form.Group>
  );
}

/** Toggles an item in a list (used for multi-select answers). */
export const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

/** "Saturday", "On my own" or "—" for an arrive/depart answer. */
export const dayAnswer = (t: TFunction, v: string | null) => (v === 'own' ? t('q.own') : v ? t(`days.${v}`) : '—');

/** "1 day", "2 days", "No" or "—" for the ski pass answer. */
export const skipassAnswer = (t: TFunction, v: number | null) => (v == null ? '—' : t(`q.skipassDays.${v}`));
