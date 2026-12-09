import { THEME_PALETTES, type ThemePalette } from '@deadlinehero/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from './api';
import { useAuth } from './auth';
import { useFx } from './fx';

const VARS: Record<keyof ThemePalette, string> = {
  bg: '--color-abyss',
  panel: '--color-panel',
  panel2: '--color-panel-2',
  line: '--color-line',
  gold: '--color-gold',
  ember: '--color-ember',
};

/**
 * Aplică tema cumpărată din magazin peste modul întunecat sau deschis ales de utilizator,
 * schimbând variabilele de culoare ale întregii aplicații. Fără temă echipată, rămân culorile de bază.
 */
export function ShopThemeSync() {
  const { state } = useAuth();
  const { settings } = useFx();
  const authenticated = state.status === 'authenticated';
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: api.me, enabled: authenticated });
  const themeId = authenticated ? (me ?? state.user).equipped.theme : null;

  useEffect(() => {
    const root = document.documentElement.style;
    const palette = themeId ? THEME_PALETTES[themeId]?.[settings.theme] : undefined;
    for (const [key, cssVar] of Object.entries(VARS)) {
      if (palette) root.setProperty(cssVar, palette[key as keyof ThemePalette]);
      else root.removeProperty(cssVar);
    }
  }, [themeId, settings.theme]);

  return null;
}
