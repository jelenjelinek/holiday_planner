import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import { cs } from '../src/i18n/cs';
import { en } from '../src/i18n/en';

describe('the kitchen shifts summary', () => {
  it('says once, twice, 3 times (cs jednou, dvakrát, 3krát, 5krát)', async () => {
    const i18n = i18next.createInstance();
    await i18n.init({ resources: { en: { translation: en }, cs: { translation: cs } }, lng: 'en', interpolation: { escapeValue: false } });
    // As FoodStep words it: two is "twice", the rest by the language's plural rules.
    const times = (lng: string, n: number) => (n === 2 ? i18n.getFixedT(lng)('q.timesTwice') : i18n.getFixedT(lng)('q.times', { count: n }));
    const box = (lng: string, cook: number, clean: number) => i18n.getFixedT(lng)('q.shiftsHave', { cook: times(lng, cook), clean: times(lng, clean) });
    expect(box('en', 3, 1)).toBe('Cooking 3 times, cleaning once');
    expect(box('en', 1, 2)).toBe('Cooking once, cleaning twice');
    expect(box('en', 0, 0)).toBe('Cooking 0 times, cleaning 0 times');
    expect(box('cs', 3, 1)).toBe('Vaření 3krát, úklid jednou');
    expect(box('cs', 5, 2)).toBe('Vaření 5krát, úklid dvakrát');
  });
});
