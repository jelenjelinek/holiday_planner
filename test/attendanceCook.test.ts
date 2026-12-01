import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import questionnaire from '../src/pages/Questionnaire.tsx?raw';
import foodStep from '../src/pages/questionnaire/FoodStep.tsx?raw';
import { en } from '../src/i18n/en';
import { call } from './helpers';

// Obviously made-up people (public repo).
const M = 'manager@maptiler.com';
const NEW_PERSON = 'novel.sample@maptiler.com';

describe('the Attendance step asks no nickname', () => {
  it('has no nickname question or string any more', () => {
    expect(en.q).not.toHaveProperty('nickname');
    expect(questionnaire).not.toMatch(/q\.nickname|set\(\{ nickname/);
  });

  it('names people from the employee list only: its nickname, else the first name', async () => {
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [
      { email: NEW_PERSON, firstName: 'Novel', lastName: 'Sample', nickname: null },
    ] } });
    await call('/me/participant', { as: NEW_PERSON, method: 'PATCH', body: { going: 'yes' } });
    expect((await call('/me', { as: NEW_PERSON })).json).toMatchObject({ name: 'Novel', listNickname: false });
    await call('/manager/employees/import', { as: M, method: 'POST', body: { employees: [
      { email: NEW_PERSON, firstName: 'Novel', lastName: 'Sample', nickname: 'Novi' },
    ] } });
    expect((await call('/me', { as: NEW_PERSON })).json).toMatchObject({ name: 'Novi', listNickname: true });
  });
});

describe('the kitchen shift picker', () => {
  it('calls the cooking button "Cook" ("Cook 1/4"); the other Help labels stay for now', async () => {
    const i18n = i18next.createInstance();
    await i18n.init({ resources: { en: { translation: en } }, lng: 'en', interpolation: { escapeValue: false } });
    expect(`${i18n.t('q.cook')} 1/4`).toBe('Cook 1/4');
    expect(foodStep).toContain("btn('cook', cookFull, `${t('q.cook')} ");
    expect([i18n.t('trip.roleCook'), i18n.t('m.cooks')]).toEqual(['Helper', 'Help']);
  });
});
