import { EN } from './i18n-en';

/**
 * Localizarea RO/EN (Versiunea 2). Textul românesc este cheia: t('Salvează') întoarce „Save” în
 * engleză și textul însuși în română. Valorile variabile intră prin {0}, {1}…; o cheie fără
 * traducere rămâne în română, iar testul de acoperire cere ca fiecare cheie folosită să aibă una.
 */
export const LOCALES = ['ro', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_LABELS: Record<Locale, string> = { ro: 'Română', en: 'English' };

export const DICTIONARIES: Record<Locale, Readonly<Record<string, string>>> = { ro: {}, en: EN };

export function formatMessage(template: string, args: readonly unknown[]): string {
  return args.length === 0 ? template : template.replace(/\{(\d+)\}/g, (match, i: string) => (Number(i) < args.length ? String(args[Number(i)]) : match));
}

export function translate(locale: Locale, key: string, ...args: unknown[]): string {
  return formatMessage(DICTIONARIES[locale][key] ?? key, args);
}

/** Eticheta de limbă pentru formatarea datelor (Intl). */
export function intlLocale(locale: Locale): string {
  return locale === 'en' ? 'en-GB' : 'ro-RO';
}

export function isLocale(value: unknown): value is Locale {
  return value === 'ro' || value === 'en';
}
