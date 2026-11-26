import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { cs } from './cs';
import { en } from './en';

export const LANGS = ['cs', 'en'] as const;
export type Lang = (typeof LANGS)[number];
const KEY = 'holiday-lang';

const stored = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
const initial: Lang = stored === 'en' || stored === 'cs' ? stored : navigator.language.startsWith('cs') ? 'cs' : 'en';

void i18n.use(initReactI18next).init({
  resources: { cs: { translation: cs }, en: { translation: en } },
  lng: initial,
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes
});

i18n.on('languageChanged', (lng) => {
  try { localStorage.setItem(KEY, lng); } catch { /* private mode */ }
  document.documentElement.lang = lng;
});
document.documentElement.lang = initial;

export default i18n;
