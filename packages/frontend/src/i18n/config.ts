import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// English (default) - eagerly loaded
import enCommon from './en/common.json';
import enProducts from './en/products.json';
import enInventory from './en/inventory.json';
import enSales from './en/sales.json';
import enInvoices from './en/invoices.json';
import enCustomers from './en/customers.json';
import enRefunds from './en/refunds.json';
import enReports from './en/reports.json';
import enUsers from './en/users.json';
import enShifts from './en/shifts.json';

const NS = ['common', 'products', 'inventory', 'sales', 'invoices', 'customers', 'refunds', 'reports', 'users', 'shifts'] as const;

const SUPPORTED_LANGUAGES = ['en', 'hi', 'ta', 'te', 'kn', 'mr', 'bn', 'gu'] as const;

i18n.use(initReactI18next).init({
  resources: {
    en: {
      common: enCommon,
      products: enProducts,
      inventory: enInventory,
      sales: enSales,
      invoices: enInvoices,
      customers: enCustomers,
      refunds: enRefunds,
      reports: enReports,
      users: enUsers,
      shifts: enShifts,
    },
  },
  lng: 'en',
  fallbackLng: 'en',
  ns: [...NS],
  defaultNS: 'common',
  interpolation: {
    escapeValue: false,
  },
  partialBundledLanguages: true,
});

// Lazy load non-English languages on demand
export async function loadLanguageBundle(lang: string): Promise<void> {
  if (lang === 'en') return;
  if (i18n.hasResourceBundle(lang, 'common')) return;

  try {
    const modules = await Promise.all(
      NS.map(async (ns) => {
        try {
          const mod = await import(`./${lang}/${ns}.json`);
          return { ns, data: mod.default };
        } catch {
          return { ns, data: {} };
        }
      })
    );

    for (const { ns, data } of modules) {
      i18n.addResourceBundle(lang, ns, data, true, true);
    }
  } catch {
    // Fallback to English if language files not found
  }
}

// Load saved language on startup
const savedLang = localStorage.getItem('language');
if (savedLang && savedLang !== 'en') {
  loadLanguageBundle(savedLang).then(() => {
    i18n.changeLanguage(savedLang);
  });
}

export { SUPPORTED_LANGUAGES };
export default i18n;
