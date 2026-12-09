import { useQuery } from '@tanstack/react-query';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { Text, type ColorValue } from 'react-native';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/lib/auth';
import { useTheme } from '../../src/lib/theme';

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

export default function TabsLayout() {
  const { colors } = useTheme();
  useShopTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.panel, borderTopColor: colors.line, borderTopWidth: 2, minHeight: 60 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Misiuni', tabBarIcon: icon('⚔') }} />
      <Tabs.Screen name="team" options={{ title: 'Echipa', tabBarIcon: icon('⛨') }} />
      <Tabs.Screen name="shop" options={{ title: 'Magazin', tabBarIcon: icon('◈') }} />
      <Tabs.Screen name="history" options={{ title: 'Istoric', tabBarIcon: icon('📜') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: icon('☰') }} />
    </Tabs>
  );
}
