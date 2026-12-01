import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './en';

// The UI is English only. Strings still go through i18next (t('…')) so they stay in one place: src/i18n/en.ts.
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes
});

export default i18n;
