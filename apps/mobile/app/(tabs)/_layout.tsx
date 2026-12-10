import { useQuery } from '@tanstack/react-query';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { Text, View, type ColorValue } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { api } from '../../src/lib/api';
import { OfflineBanner } from '../../src/lib/offline';
import { ACTIVE_TASKS_KEY } from '../../src/lib/queries';
import { syncReminders, useReminderPrefs } from '../../src/lib/reminders';
import { useAuth } from '../../src/lib/auth';
import { useTheme } from '../../src/lib/theme';
import { t } from '../../src/lib/i18n';

function icon(glyph: string) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ color, fontSize: 20 }}>{glyph}</Text>;
  };
}

/** Aplică tema cumpărată din magazin cât timp utilizatorul e autentificat. */
function useShopTheme() {
  const { state } = useAuth();
  const { setShopTheme } = useTheme();
  const authenticated = state.status === 'authenticated';
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: api.me, enabled: authenticated });
  const themeId = authenticated ? (me ?? state.user).equipped.theme : null;
  useEffect(() => {
    setShopTheme(themeId);
    return () => setShopTheme(null);
  }, [themeId, setShopTheme]);
}

/**
 * Ține notificările programate în acord cu misiunile active (aceeași cache ca Tabla de misiuni)
 * și deschide aplicația pe Tabla de misiuni la atingerea unei notificări.
 */
function useReminderSync() {
  const { state } = useAuth();
  const prefs = useReminderPrefs();
  const authenticated = state.status === 'authenticated';
  const { data } = useQuery({
    queryKey: ACTIVE_TASKS_KEY,
    queryFn: () => api.tasks.list(['UPCOMING', 'OVERDUE']),
    enabled: authenticated,
    refetchInterval: 60_000,
  });
  useEffect(() => {
    if (data) void syncReminders(data.items).catch(() => undefined);
  }, [data, prefs]);
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(() => router.navigate('/'));
    return () => subscription.remove();
  }, []);
}

export default function TabsLayout() {
  const { colors } = useTheme();
  useShopTheme();
  useReminderSync();
  return (
    <View style={{ flex: 1 }}>
      <OfflineBanner />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.gold,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: { backgroundColor: colors.panel, borderTopColor: colors.line, borderTopWidth: 2, minHeight: 60 },
          tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
        }}
      >
        <Tabs.Screen name="index" options={{ title: t('Misiuni'), tabBarIcon: icon('⚔') }} />
        <Tabs.Screen name="team" options={{ title: t('Echipa'), tabBarIcon: icon('⛨') }} />
        <Tabs.Screen name="shop" options={{ title: t('Magazin'), tabBarIcon: icon('◈') }} />
        <Tabs.Screen name="history" options={{ title: t('Istoric'), tabBarIcon: icon('📜') }} />
        <Tabs.Screen name="profile" options={{ title: t('Profil'), tabBarIcon: icon('☰') }} />
      </Tabs>
    </View>
  );
}
