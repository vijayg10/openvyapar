/**
 * Locale-aware formatting utilities using the Intl API.
 * All functions accept an optional BCP 47 locale string.
 * When omitted the locale defaults to 'en-IN'.
 */

const LOCALE_MAP: Record<string, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  mr: 'mr-IN',
  bn: 'bn-IN',
  gu: 'gu-IN',
};

function resolveLocale(locale?: string): string {
  if (!locale) return 'en-IN';
  return LOCALE_MAP[locale] ?? locale;
}

/**
 * Format an amount as Indian Rupees (INR) with the appropriate locale.
 *
 * @example
 * formatCurrency(1500)        // "₹1,500.00"
 * formatCurrency(1500, 'hi')  // "₹1,500.00" (Hindi numerals depend on browser)
 */
export function formatCurrency(amount: number, locale?: string): string {
  return new Intl.NumberFormat(resolveLocale(locale), {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Format a date using the locale-appropriate medium date style.
 *
 * @example
 * formatDate(new Date(), 'en')  // "14 May 2026"
 * formatDate(new Date(), 'ta')  // "14 மே 2026" (Tamil)
 */
export function formatDate(date: Date | string | number, locale?: string): string {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat(resolveLocale(locale), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(d);
}

/**
 * Format a number using the locale-appropriate number formatting.
 *
 * @example
 * formatNumber(123456.78, 'en')  // "1,23,456.78" (Indian grouping)
 * formatNumber(123456.78, 'bn')  // "১,২৩,৪৫৬.৭৮" (Bengali numerals)
 */
export function formatNumber(num: number, locale?: string): string {
  return new Intl.NumberFormat(resolveLocale(locale)).format(num);
}
