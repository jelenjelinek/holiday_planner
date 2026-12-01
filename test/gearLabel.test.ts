import { describe, expect, it } from 'vitest';
import fields from '../src/pages/questionnaire/fields.tsx?raw';
import gearStep from '../src/pages/questionnaire/GearStep.tsx?raw';
import reviewStep from '../src/pages/questionnaire/ReviewStep.tsx?raw';
import { en } from '../src/i18n/en';

// The tests type-check without JSX (tsconfig.worker.json), so the wiring is checked in the source; the browser check
// confirms the rendering.
describe('the Gear step\'s own-gear question', () => {
  it('is the question plus a hint, as two plain strings', () => {
    expect(en.q.gearNote).toBe('What do you bring for yourself?');
    expect(en.q.gearNoteHint).toBe('(any other useful equipment)');
    expect(`${en.q.gearNote}${en.q.gearNoteHint}`).not.toMatch(/[<>]/);
  });

  it('shows the hint in normal weight inside the bold label, so the textarea is named by both', () => {
    expect(fields).toContain('<Form.Label className="fw-semibold">{label}{hint && <> <span className="fw-normal">{hint}</span></>}</Form.Label>');
    expect(gearStep).toContain("label={t('q.gearNote')} hint={t('q.gearNoteHint')}");
  });

  it('shows the Review row the same way', () => {
    expect(reviewStep).toContain('{t(\'q.gearNote\')} <span className="fw-normal">{t(\'q.gearNoteHint\')}</span>');
  });
});
