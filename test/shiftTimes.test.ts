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

describe('the "would like to room / travel with you" line', async () => {
  const { andList: list } = await import('../src/lib/names');
  // Czech keeps "a" on the line of the next name (a non-breaking space, as Czech typography wants).
  const andList = (names: string[], lng: string) => list(names, lng).replace(/\u00a0/g, ' ');
  it('lists the names first: "Eva", "Eva and Tom", "Eva, Tom and Jana" (cs "Eva, Tom a Jana")', () => {
    expect(andList(['Eva'], 'en')).toBe('Eva');
    expect(andList(['Eva', 'Tom'], 'en')).toBe('Eva and Tom');
    expect(andList(['Eva', 'Tom', 'Jana'], 'en')).toBe('Eva, Tom and Jana');
    expect(andList(['Eva', 'Tom', 'Jana'], 'cs')).toBe('Eva, Tom a Jana');
  });
  it('reads naturally in both languages, without guessing anyone\'s gender in Czech', async () => {
    const i18n = i18next.createInstance();
    await i18n.init({ resources: { en: { translation: en }, cs: { translation: cs } }, lng: 'en', interpolation: { escapeValue: false } });
    const line = (lng: string, key: string, names: string[]) => i18n.getFixedT(lng)(key, { names: andList(names, lng), count: names.length });
    expect(list(['Eva', 'Tom'], 'cs')).toBe('Eva a\u00a0Tom');
    expect(line('en', 'q.chosenRoom', ['Eva'])).toBe('Eva would like to share a room with you. Choose them too if you agree.');
    expect(line('en', 'q.chosenRoom', ['Eva', 'Tom'])).toBe('Eva and Tom would like to share a room with you. Choose them too if you agree.');
    expect(line('en', 'q.chosenRide', ['Eva', 'Tom', 'Jana'])).toBe('Eva, Tom and Jana would like to travel with you. Choose them too if you agree.');
    expect(line('cs', 'q.chosenRoom', ['Eva'])).toBe('Eva chce bydlet s vámi. Pokud souhlasíte, vyberte v seznamu také toto jméno.');
    expect(line('cs', 'q.chosenRoom', ['Eva', 'Tom'])).toBe('Eva a Tom chtějí bydlet s vámi. Pokud souhlasíte, vyberte v seznamu také tato jména.');
    expect(line('cs', 'q.chosenRide', ['Eva', 'Tom', 'Jana', 'Petr', 'Ola'])).toBe('Eva, Tom, Jana, Petr a Ola chtějí cestovat s vámi. Pokud souhlasíte, vyberte v seznamu také tato jména.');
  });
});
