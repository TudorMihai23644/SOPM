import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';
import { useSyncExternalStore } from 'react';
import { formatDateTime } from './time';
import { t } from './i18n';

/**
 * Modul offline (Versiunea 2): ultimele date încărcate se păstrează în browser și se arată
 * când nu există conexiune. Acțiunile așteaptă conexiunea: recompensele se verifică pe server,
 * după ceasul serverului, deci o finalizare „din offline” nu ar putea fi verificată corect.
 */
const STORAGE_KEY = 'deadlinehero-cache';
export const CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

const persister = createSyncStoragePersister({ storage: window.localStorage, key: STORAGE_KEY, throttleTime: 2000 });

export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister,
  maxAge: CACHE_MAX_AGE,
  // Schimbă valoarea când forma datelor se schimbă, ca să nu se citească un cache vechi.
  buster: 'v2',
};

/** La ieșirea din cont: datele salvate pe acest calculator se șterg. */
export function clearOfflineCache(): void {
  window.localStorage.removeItem(STORAGE_KEY);
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    (listener) => onlineManager.subscribe(listener),
    () => onlineManager.isOnline(),
  );
}

/** Banda de jos care spune că aplicația arată datele salvate. */
export function OfflineBanner() {
  const online = useOnline();
  const queryClient = useQueryClient();
  if (online) return null;
  const synced = queryClient.getQueryState(['me'])?.dataUpdatedAt;
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 lg:bottom-0 border-t-2 border-gold bg-abyss/95 px-4 py-2 text-center text-sm text-ink shadow-[0_-6px_20px_rgb(0_0_0/0.6)]"
    >
      <strong className="font-display text-gold">{t('Ești offline.')}</strong>{' '}{t('Vezi ultimele date salvate')}
      {synced ? <> ({formatDateTime(new Date(synced).toISOString())})</> : null}{t('. Acțiunile revin când se reface conexiunea.')}
    </div>
  );
}
