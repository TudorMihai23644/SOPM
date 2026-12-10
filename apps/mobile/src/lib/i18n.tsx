import { intlLocale, isLocale, translate, type Locale } from '@deadlinehero/shared';
import * as SecureStore from 'expo-secure-store';
import { Fragment, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

/**
 * Limba interfeței (Versiunea 2): română sau engleză, aleasă în Profil și păstrată pe telefon.
 * t() se poate apela oriunde la randare; la schimbarea limbii, ecranele se redesenează integral.
 */
const STORAGE_KEY = 'locale';
let current: Locale = 'ro';
let loaded = false;
const listeners = new Set<() => void>();

export function t(key: string | null | undefined, ...args: unknown[]): string {
  return key ? translate(current, key, ...args) : '';
}

export function getLocale(): Locale {
  return current;
}

export function dateLocale(): string {
  return intlLocale(current);
}

export async function setLocale(locale: Locale): Promise<void> {
  if (locale === current) return;
  current = locale;
  for (const listener of listeners) listener();
  await SecureStore.setItemAsync(STORAGE_KEY, locale).catch(() => undefined);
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

/** Încarcă limba salvată, apoi redesenează tot ce conține la fiecare schimbare de limbă. */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(loaded);
  const locale = useLocale();
  useEffect(() => {
    if (loaded) return;
    void SecureStore.getItemAsync(STORAGE_KEY)
      .catch(() => null)
      .then((saved) => {
        if (isLocale(saved)) current = saved;
        loaded = true;
        setReady(true);
      });
  }, []);
  if (!ready) return null;
  return <Fragment key={locale}>{children}</Fragment>;
}
