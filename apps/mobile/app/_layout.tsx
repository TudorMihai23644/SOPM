import { focusManager, QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Loading } from '../src/components/ui';
import { AuthProvider, useAuth } from '../src/lib/auth';
import { LocaleProvider } from '../src/lib/i18n';
import { CACHE_MAX_AGE, persistOptions } from '../src/lib/offline';
import { ThemeProvider, useTheme } from '../src/lib/theme';
import { t } from '../src/lib/i18n';

// gcTime acoperă durata cache-ului salvat, ca datele să rămână disponibile offline.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, gcTime: CACHE_MAX_AGE } } });

// Datele se reîmprospătează când aplicația revine în prim-plan.
AppState.addEventListener('change', (status) => focusManager.setFocused(status === 'active'));

function RootStack() {
  const { state } = useAuth();
  const { colors, name } = useTheme();

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.bg);
  }, [colors.bg]);

  if (state.status === 'loading') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.bg }}>
        <Loading text={t('Se aprind torțele…')} />
      </View>
    );
  }

  const authed = state.status === 'authenticated';
  const modal = {
    presentation: 'modal' as const,
    headerShown: true,
    headerStyle: { backgroundColor: colors.panel },
    headerTintColor: colors.gold,
    headerTitleStyle: { color: colors.ink },
  };

  return (
    <>
      <StatusBar style={name === 'light' ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Protected guard={authed}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="task" options={{ ...modal, title: t('Misiune') }} />
          <Stack.Screen name="quest-new" options={{ ...modal, title: t('Shared Quest nou') }} />
          <Stack.Screen name="focus" options={{ ...modal, title: t('Focus'), gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!authed}>
          <Stack.Screen name="login" />
          <Stack.Screen name="register" />
          <Stack.Screen name="forgot" options={{ ...modal, title: t('Parolă uitată') }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
          <ThemeProvider>
            <AuthProvider>
              <LocaleProvider>
                <RootStack />
              </LocaleProvider>
            </AuthProvider>
          </ThemeProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
