import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import common from './en/common.json';
import admin from './en/admin.json';

i18n.use(initReactI18next).init({
  resources: {
    en: {
      common,
      admin,
    },
  },
  lng: 'en',
  fallbackLng: 'en',
  ns: ['common', 'admin'],
  defaultNS: 'common',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
