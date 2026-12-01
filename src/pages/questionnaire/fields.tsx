import { useEffect, useId, useState } from 'react';
import type { TFunction } from 'i18next';
import { ButtonGroup, Form, ToggleButton } from 'react-bootstrap';

/** One-choice question as a row of toggle buttons. */
export function Choice({ label, value, options, onChange, large }: { label: string; value: string | null; options: [string, string][]; onChange: (v: string) => void; large?: boolean }) {
  const id = useId();
  return (
    <Form.Group>
      <Form.Label className="fw-semibold d-block">{label}</Form.Label>
      <ButtonGroup className={`choice-group${large ? ' choice-group-lg' : ''}`}>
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
export function BlurText({ label, hint, value, placeholder, onSave, as, id }: { label: string; hint?: string; value: string; placeholder?: string; onSave: (v: string) => void; as?: 'textarea'; id: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <Form.Group controlId={id}>
      {/* The question in bold; a hint after it in normal weight, still part of the field's name. */}
      <Form.Label className="fw-semibold">{label}{hint && <> <span className="fw-normal">{hint}</span></>}</Form.Label>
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
