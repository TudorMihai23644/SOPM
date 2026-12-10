import { useQuery } from '@tanstack/react-query';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { View, type ColorValue } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { api } from '../../src/lib/api';
import { OfflineBanner } from '../../src/lib/offline';
import { ACTIVE_TASKS_KEY } from '../../src/lib/queries';
import { syncReminders, useReminderPrefs } from '../../src/lib/reminders';
import { useAuth } from '../../src/lib/auth';
import { useTheme } from '../../src/lib/theme';
import { t } from '../../src/lib/i18n';

/** Pictogramele filelor, desenate cu linie, la fel ca bara laterală de pe web. */
const ICONS = {
  quests: [<Path key="a" d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" />],
  team: [<Circle key="a" cx="9" cy="8" r="3.5" />, <Path key="b" d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" />],
  shop: [<Path key="a" d="M4 7h16l-1.5 12a2 2 0 0 1-2 1.8h-9a2 2 0 0 1-2-1.8z" />, <Path key="b" d="M9 10V6a3 3 0 0 1 6 0v4" />],
  history: [<Path key="a" d="M3 12a9 9 0 1 0 3-6.7L3 8" />, <Path key="b" d="M3 3v5h5M12 7v5l4 2" />],
  profile: [<Circle key="a" cx="12" cy="8" r="4" />, <Path key="b" d="M4 21a8 8 0 0 1 16 0" />],
};

function icon(name: keyof typeof ICONS) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        {ICONS[name]}
      </Svg>
    );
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
          tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.line, borderTopWidth: 1 },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        }}
      >
        <Tabs.Screen name="index" options={{ title: t('Misiuni'), tabBarIcon: icon('quests') }} />
        <Tabs.Screen name="team" options={{ title: t('Echipa'), tabBarIcon: icon('team') }} />
        <Tabs.Screen name="shop" options={{ title: t('Magazin'), tabBarIcon: icon('shop') }} />
        <Tabs.Screen name="history" options={{ title: t('Istoric'), tabBarIcon: icon('history') }} />
        <Tabs.Screen name="profile" options={{ title: t('Profil'), tabBarIcon: icon('profile') }} />
      </Tabs>
    </View>
  );
}
