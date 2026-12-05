export type ThemeScene = 'meadow' | 'forest' | 'town' | 'castle' | 'parent';

export const THEME_SCENES: ThemeScene[] = ['meadow', 'forest', 'town', 'castle', 'parent'];

export interface ThemeSceneAsset {
  desktop: string;
  mobile?: string;
}

export interface ThemePalette {
  accent?: string;
  accentSoft?: string;
  surface?: string;
  ink?: string;
}

export interface ThemeArtAsset {
  src: string;
  scaleClass?: string;
  posClass?: string;
}

export type ThemeArtMap = Partial<Record<string, ThemeArtAsset>>;

export interface ThemeDefinition {
  id: string;
  label: string;
  tagline?: string;
  version: number;
  preview?: string;
  palette: ThemePalette;
  scenes: Record<ThemeScene, ThemeSceneAsset>;
  /** Optional wide map background for the journey screen. Missing falls back to the bundled forest map. */
  map?: ThemeSceneAsset;
  /** Optional background for the lesson picker. Missing falls back to a level-specific theme scene. */
  picker?: ThemeSceneAsset;
  /** Optional overrides for station cards. Missing entries fall back to the bundled forest art. */
  stations?: ThemeArtMap;
  /** Optional overrides for lesson cards. Missing entries fall back to the bundled forest art. */
  lessons?: ThemeArtMap;
}

export interface ThemeIndexEntry {
  id: string;
  label: string;
  tagline?: string;
  preview?: string;
  manifest: string;
}

export interface ThemeIndex {
  defaultTheme: string;
  themes: ThemeIndexEntry[];
}
