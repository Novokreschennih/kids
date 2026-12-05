import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from 'react';
import { DEFAULT_THEME_ID, DEFAULT_THEME_INDEX, FOREST_THEME } from './defaultTheme';
import { fetchTheme, fetchThemeIndex, resolveThemeId } from './loader';
import type { ThemeDefinition, ThemeIndexEntry } from './types';

export interface ThemeContextValue {
  theme: ThemeDefinition;
  themes: ThemeIndexEntry[];
  themeId: string;
  isLoading: boolean;
  isPickerOpen: boolean;
  openPicker: () => void;
  closePicker: () => void;
  setTheme: (themeId: string) => void;
  cssVariables: CSSProperties;
}

const DEFAULT_CONTEXT: ThemeContextValue = {
  theme: FOREST_THEME,
  themes: DEFAULT_THEME_INDEX.themes,
  themeId: DEFAULT_THEME_ID,
  isLoading: false,
  isPickerOpen: false,
  openPicker: () => undefined,
  closePicker: () => undefined,
  setTheme: () => undefined,
  cssVariables: {},
};

const ThemeContext = createContext<ThemeContextValue>(DEFAULT_CONTEXT);

export const useTheme = (): ThemeContextValue => useContext(ThemeContext);

export const ThemeProvider = ThemeContext.Provider;

export function useThemeController(
  themeId: string,
  onThemeChange: (themeId: string) => void
): ThemeContextValue {
  const [index, setIndex] = useState(DEFAULT_THEME_INDEX);
  const [theme, setThemeState] = useState<ThemeDefinition>(FOREST_THEME);
  const [isLoading, setIsLoading] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchThemeIndex()
      .then((next) => {
        if (!cancelled) setIndex(next);
      })
      .catch(() => {
        // Keep the built-in forest index; the app stays usable offline.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const resolvedThemeId = resolveThemeId(themeId, index.themes);
  const selectedEntry = index.themes.find((entry) => entry.id === resolvedThemeId) ?? index.themes[0];

  useEffect(() => {
    let cancelled = false;
    if (!selectedEntry) {
      setThemeState(FOREST_THEME);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    fetchTheme(selectedEntry)
      .then((next) => {
        if (!cancelled) setThemeState(next);
      })
      .catch(() => {
        // A broken or unavailable theme must never block the lesson.
        if (!cancelled) setThemeState(FOREST_THEME);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedEntry?.id, selectedEntry?.manifest]);

  const setTheme = useCallback(
    (nextThemeId: string) => {
      onThemeChange(nextThemeId);
    },
    [onThemeChange]
  );

  const openPicker = useCallback(() => setIsPickerOpen(true), []);
  const closePicker = useCallback(() => setIsPickerOpen(false), []);

  const cssVariables = useMemo<CSSProperties>(() => {
    const variables: Record<string, string> = {};
    const palette = theme.palette;
    if (palette.accent) variables['--theme-accent'] = palette.accent;
    if (palette.accentSoft) variables['--theme-accent-soft'] = palette.accentSoft;
    if (palette.surface) variables['--theme-surface'] = palette.surface;
    if (palette.ink) variables['--theme-ink'] = palette.ink;
    return variables as CSSProperties;
  }, [theme.palette]);

  return useMemo(
    () => ({
      theme,
      themes: index.themes,
      themeId: resolvedThemeId,
      isLoading,
      isPickerOpen,
      openPicker,
      closePicker,
      setTheme,
      cssVariables,
    }),
    [
      theme,
      index.themes,
      resolvedThemeId,
      isLoading,
      isPickerOpen,
      openPicker,
      closePicker,
      setTheme,
      cssVariables,
    ]
  );
}
