import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { THEME_PALETTES } from '@deadlinehero/shared';
import { AccessibilityInfo, useColorScheme } from 'react-native';

/**
 * Tokenii de design: aceleași roluri de culoare ca pe web (negru și vin; aurul doar pentru pradă),
 * cu variantă deschisă și închisă. Contrastul textului respectă WCAG AA.
 */
const dark = {
  bg: '#0a0406',
  panel: '#1a0a0f',
  panel2: '#2b1018',
  line: '#5a2130',
  ink: '#f4e6e8',
  muted: '#b9979d',
  gold: '#ea5a72',
  onGold: '#ffffff',
  coin: '#e8bd5f',
  ember: '#ff7a45',
  blood: '#ff3d4f',
  heal: '#7cc35a',
  mana: '#6aa4e6',
  arcane: '#b297e0',
};

const light: typeof dark = {
  bg: '#f6eced',
  panel: '#fdf7f8',
  panel2: '#f1dfe2',
  line: '#d3a2ab',
  ink: '#2a0f15',
  muted: '#6e4a52',
  gold: '#8e1b33',
  onGold: '#ffffff',
  coin: '#855600',
  ember: '#a3470a',
  blood: '#b0202a',
  heal: '#2d6f1d',
  mana: '#1d5ba3',
  arcane: '#64469f',
};

export type Palette = typeof dark;
export type ThemeName = 'dark' | 'light';

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 16 } as const;
/** Ținta tactilă minimă din specificații. */
export const TOUCH = 44;
export const font = {
  display: { fontWeight: '800' as const, letterSpacing: 0.5 },
  label: { fontSize: 12, fontWeight: '700' as const, letterSpacing: 1.2, textTransform: 'uppercase' as const },
};

interface Settings {
  theme: ThemeName | 'system';
  /** Mod calm: fără animații și fără vibrații. */
  calm: boolean;
}

interface ThemeContextValue {
  colors: Palette;
  name: ThemeName;
  settings: Settings;
  /** Animații oprite: mod calm sau „reduce motion” din sistem. */
  reduceMotion: boolean;
  setSettings: (next: Partial<Settings>) => void;
  /** Tema cumpărată din magazin (sau null), aplicată peste paleta de bază. */
  setShopTheme: (themeId: string | null) => void;
}

const STORAGE_KEY = 'deadlinehero.settings';
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [settings, setSettingsState] = useState<Settings>({ theme: 'system', calm: false });
  const [systemReduceMotion, setSystemReduceMotion] = useState(false);
  const [shopTheme, setShopTheme] = useState<string | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(STORAGE_KEY)
      .then((raw) => raw && setSettingsState((s) => ({ ...s, ...(JSON.parse(raw) as Partial<Settings>) })))
      .catch(() => undefined);
    void AccessibilityInfo.isReduceMotionEnabled().then(setSystemReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemReduceMotion);
    return () => sub.remove();
  }, []);

  const setSettings = useCallback((next: Partial<Settings>) => {
    setSettingsState((current) => {
      const merged = { ...current, ...next };
      void SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(merged)).catch(() => undefined);
      return merged;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const name: ThemeName = settings.theme === 'system' ? (system === 'light' ? 'light' : 'dark') : settings.theme;
    const base = name === 'light' ? light : dark;
    const shop = shopTheme ? THEME_PALETTES[shopTheme]?.[name] : undefined;
    return {
      colors: shop ? { ...base, ...shop } : base,
      name,
      settings,
      reduceMotion: settings.calm || systemReduceMotion,
      setSettings,
      setShopTheme,
    };
  }, [settings, system, systemReduceMotion, setSettings, shopTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme trebuie folosit în ThemeProvider');
  return context;
}
