import { describe, expect, it } from 'vitest';
import { afterSubmit, doorTargets } from '../src/lib/doors';
import { timelinePos } from '../src/lib/registration';

describe('the crossroads doors', () => {
  it('main door: always the questionnaire; the window opens into My trip once registered (submitted, coming), shut before', () => {
    const sent = '2026-12-08T10:00:00Z';
    for (const p of [undefined, { submittedAt: null, going: 'yes' }, { submittedAt: sent, going: 'yes' }]) {
      expect(doorTargets({ isManager: false }, p).main).toBe('/questionnaire');
    }
    expect(doorTargets({ isManager: false }, undefined).window).toBeNull();
    expect(doorTargets({ isManager: false }, { submittedAt: null, going: 'yes' }).window).toBeNull(); // half-way
    expect(doorTargets({ isManager: false }, { submittedAt: sent, going: 'no' }).window).toBeNull(); // not coming
    expect(doorTargets({ isManager: false }, { submittedAt: sent, going: 'yes' }).window).toBe('/my-trip');
  });
  it('side door: the manager pages for managers; locked (no target) for attendees', () => {
    expect(doorTargets({ isManager: true }, undefined).side).toBe('/manager');
    expect(doorTargets({ isManager: false }, { submittedAt: '2026-12-08T10:00:00Z', going: 'yes' }).side).toBeNull();
  });
});

describe('after submitting', () => {
  it('people coming go to the house; people not coming keep the banner', () => {
    expect(afterSubmit({ going: 'yes' })).toBe('house');
    expect(afterSubmit({ going: 'no' })).toBe('banner');
  });
});

describe('the registration timeline', () => {
  const opens = '2026-12-07T09:00:00+01:00';
  const closes = '2026-12-20T23:59:00+01:00';
  it('shows where today sits between the dates', () => {
    expect(timelinePos(opens, closes, new Date('2026-12-01T12:00:00Z'))).toBe(0);
    expect(timelinePos(opens, closes, new Date('2026-12-25T12:00:00Z'))).toBe(100);
    const mid = new Date((new Date(opens).getTime() + new Date(closes).getTime()) / 2);
    expect(timelinePos(opens, closes, mid)).toBe(50);
  });
});
