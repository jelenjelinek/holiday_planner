import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import { en } from '../src/i18n/en';

const init = async () => {
  const i18n = i18next.createInstance();
  await i18n.init({ resources: { en: { translation: en } }, lng: 'en', interpolation: { escapeValue: false } });
  return i18n;
};

describe('the kitchen shifts summary', () => {
  it('says once, twice, 3 times', async () => {
    const i18n = await init();
    // As FoodStep words it: two is "twice", the rest by the plural rules.
    const times = (n: number) => (n === 2 ? i18n.t('q.timesTwice') : i18n.t('q.times', { count: n }));
    const box = (cook: number, clean: number) => i18n.t('q.shiftsHave', { cook: times(cook), clean: times(clean) });
    expect(box(3, 1)).toBe('Cooking 3 times, cleaning once');
    expect(box(1, 2)).toBe('Cooking once, cleaning twice');
    expect(box(0, 0)).toBe('Cooking 0 times, cleaning 0 times');
  });
});

describe('the "would like to room / travel with you" line', async () => {
  const { andList } = await import('../src/lib/names');
  it('lists the names first: "Eva", "Eva and Tom", "Eva, Tom and Jana"', () => {
    expect(andList(['Eva'])).toBe('Eva');
    expect(andList(['Eva', 'Tom'])).toBe('Eva and Tom');
    expect(andList(['Eva', 'Tom', 'Jana'])).toBe('Eva, Tom and Jana');
  });
  it('reads naturally', async () => {
    const i18n = await init();
    const line = (key: string, names: string[]) => i18n.t(key, { names: andList(names), count: names.length });
    expect(line('q.chosenRoom', ['Eva'])).toBe('Eva would like to share a room with you. Choose them too if you agree.');
    expect(line('q.chosenRoom', ['Eva', 'Tom'])).toBe('Eva and Tom would like to share a room with you. Choose them too if you agree.');
    expect(line('q.chosenRide', ['Eva', 'Tom', 'Jana'])).toBe('Eva, Tom and Jana would like to travel with you. Choose them too if you agree.');
  });
});
