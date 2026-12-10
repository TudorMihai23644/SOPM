import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';
import { useSyncExternalStore } from 'react';
import { Text, View } from 'react-native';
import { space, useTheme } from './theme';
import { formatDateTime } from './time';
import { t } from './i18n';

/**
 * Modul offline (Versiunea 2): ultimele date încărcate se păstrează pe telefon și se arată
 * când nu există conexiune. Acțiunile așteaptă conexiunea, fiindcă recompensele se verifică
 * pe server, după ceasul serverului.
 */
const STORAGE_KEY = 'deadlinehero-cache';
export const CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

// react-query află de la NetInfo când telefonul pierde sau recapătă conexiunea.
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
);

export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: createAsyncStoragePersister({ storage: AsyncStorage, key: STORAGE_KEY, throttleTime: 2000 }),
  maxAge: CACHE_MAX_AGE,
  buster: 'v2',
};

/** La ieșirea din cont: datele salvate pe telefon se șterg. */
export function clearOfflineCache(): Promise<void> {
  return AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
}

function subscribe(listener: () => void) {
  return onlineManager.subscribe(listener);
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => onlineManager.isOnline());
}

export function OfflineBanner() {
  const online = useOnline();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  if (online) return null;
  const synced = queryClient.getQueryState(['me'])?.dataUpdatedAt;
  return (
    <View
      accessibilityRole="alert"
      style={{ backgroundColor: colors.panel2, borderTopWidth: 2, borderTopColor: colors.gold, padding: space.sm }}
    >
      <Text style={{ color: colors.ink, textAlign: 'center' }}>
        <Text style={{ color: colors.gold, fontWeight: '800' }}>{t('Ești offline.')}{' '}</Text>
        {t('Vezi ultimele date salvate')}{synced ? ` (${formatDateTime(new Date(synced).toISOString())})` : ''}{t('. Acțiunile revin când se reface conexiunea.')}
      </Text>
    </View>
  );
}
