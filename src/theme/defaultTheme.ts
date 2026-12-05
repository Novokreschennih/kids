import type { ThemeDefinition, ThemeIndex } from './types';

export const DEFAULT_THEME_ID = 'forest';

export const FOREST_THEME: ThemeDefinition = {
  id: DEFAULT_THEME_ID,
  label: 'Сказочный лес',
  tagline: 'Умка, книжки и лесные тропинки',
  version: 1,
  preview: '/src/assets/images/scenes/forest.webp',
  palette: {
    accent: '#0ea5e9',
    accentSoft: '#e0f2fe',
    surface: '#fffdf9',
    ink: '#0f172a',
  },
  picker: {
    desktop: '/themes/forest/picker.webp',
  },
  scenes: {
    meadow: {
      desktop: '/src/assets/images/scenes/meadow.webp',
      mobile: '/src/assets/images/scenes/meadow-mobile.webp',
    },
    forest: {
      desktop: '/src/assets/images/scenes/forest.webp',
      mobile: '/src/assets/images/scenes/forest-mobile.webp',
    },
    town: {
      desktop: '/src/assets/images/scenes/town.webp',
      mobile: '/src/assets/images/scenes/town-mobile.webp',
    },
    castle: {
      desktop: '/src/assets/images/scenes/castle.webp',
      mobile: '/src/assets/images/scenes/castle-mobile.webp',
    },
    parent: {
      desktop: '/src/assets/images/scenes/parent.webp',
      mobile: '/src/assets/images/scenes/parent-mobile.webp',
    },
  },
};

export const DEFAULT_THEME_INDEX: ThemeIndex = {
  defaultTheme: DEFAULT_THEME_ID,
  themes: [
    {
      id: DEFAULT_THEME_ID,
      label: FOREST_THEME.label,
      tagline: FOREST_THEME.tagline,
      preview: FOREST_THEME.preview,
      manifest: '/themes/forest/theme.json',
    },
  ],
};
