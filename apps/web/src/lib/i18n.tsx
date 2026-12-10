import { intlLocale, isLocale, translate, type Locale } from '@deadlinehero/shared';
import { Fragment, useSyncExternalStore, type ReactNode } from 'react';

/**
 * Limba interfeței (Versiunea 2): română sau engleză, aleasă în Profil și păstrată în browser.
 * t() se poate apela oriunde la randare; la schimbarea limbii, aplicația se redesenează integral.
 */
const STORAGE_KEY = 'deadlinehero-locale';
let current: Locale = isLocale(window.localStorage.getItem(STORAGE_KEY)) ? (window.localStorage.getItem(STORAGE_KEY) as Locale) : 'ro';
document.documentElement.lang = current;
const listeners = new Set<() => void>();

export function t(key: string | null | undefined, ...args: unknown[]): string {
  return key ? translate(current, key, ...args) : '';
}

export function getLocale(): Locale {
  return current;
}

/** Eticheta Intl pentru date și numere în limba curentă. */
export function dateLocale(): string {
  return intlLocale(current);
}

export function setLocale(locale: Locale): void {
  if (locale === current) return;
  current = locale;
  window.localStorage.setItem(STORAGE_KEY, locale);
  document.documentElement.lang = locale;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, getLocale);
}

/** Redesenează tot ce conține când se schimbă limba (textele vin din t(), nu din stare). */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  return <Fragment key={locale}>{children}</Fragment>;
}
