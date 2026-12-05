import { DEFAULT_THEME_ID, DEFAULT_THEME_INDEX, FOREST_THEME } from './defaultTheme';
import {
  THEME_SCENES,
  type ThemeArtAsset,
  type ThemeArtMap,
  type ThemeDefinition,
  type ThemeIndex,
  type ThemeIndexEntry,
  type ThemePalette,
  type ThemeScene,
  type ThemeSceneAsset,
} from './types';

const THEME_INDEX_URL = '/themes/index.json';
const URL_BASE = 'https://app.local';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export function resolveAssetUrl(value: string | undefined, baseUrl: string): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  if (/^(?:https?:)?\/\//i.test(trimmed) || trimmed.startsWith('data:')) return trimmed;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const base = new URL(baseUrl, URL_BASE);
    const resolved = new URL(trimmed, base);
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return trimmed;
  }
}

function normalizeSceneAsset(
  value: unknown,
  baseUrl: string,
  fallback: ThemeSceneAsset
): ThemeSceneAsset {
  if (typeof value === 'string') {
    const desktop = resolveAssetUrl(value, baseUrl);
    return desktop ? { desktop } : fallback;
  }
  if (!isRecord(value)) return fallback;

  const desktop =
    resolveAssetUrl(stringValue(value.desktop), baseUrl) ??
    resolveAssetUrl(stringValue(value.mobile), baseUrl) ??
    fallback.desktop;
  const mobile =
    resolveAssetUrl(stringValue(value.mobile), baseUrl) ??
    (desktop === fallback.desktop ? fallback.mobile : undefined);

  return { desktop, ...(mobile ? { mobile } : {}) };
}

function normalizePalette(value: unknown): ThemePalette {
  const palette = { ...FOREST_THEME.palette };
  if (!isRecord(value)) return palette;
  for (const key of ['accent', 'accentSoft', 'surface', 'ink'] as const) {
    const next = stringValue(value[key]);
    if (next) palette[key] = next;
  }
  return palette;
}

function normalizeArtMap(value: unknown, baseUrl: string): ThemeArtMap | undefined {
  if (!isRecord(value)) return undefined;
  const result: ThemeArtMap = {};
  for (const [id, raw] of Object.entries(value)) {
    if (typeof raw === 'string') {
      const src = resolveAssetUrl(raw, baseUrl);
      if (src) result[id] = { src };
      continue;
    }
    if (!isRecord(raw)) continue;
    const src = resolveAssetUrl(stringValue(raw.src), baseUrl);
    if (!src) continue;
    const asset: ThemeArtAsset = {
      src,
      ...(stringValue(raw.scaleClass) ? { scaleClass: stringValue(raw.scaleClass) } : {}),
      ...(stringValue(raw.posClass) ? { posClass: stringValue(raw.posClass) } : {}),
    };
    result[id] = asset;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

export function normalizeThemeManifest(
  raw: unknown,
  entry: ThemeIndexEntry
): ThemeDefinition {
  if (!isRecord(raw)) {
    throw new Error(`Theme manifest for "${entry.id}" is not an object`);
  }

  const id = stringValue(raw.id) ?? stringValue(entry.id);
  if (!id) throw new Error('Theme manifest has no id');

  const baseUrl = entry.manifest;
  const rawScenes = isRecord(raw.scenes) ? raw.scenes : {};
  const scenes = Object.fromEntries(
    THEME_SCENES.map((scene) => [
      scene,
      normalizeSceneAsset(rawScenes[scene], baseUrl, FOREST_THEME.scenes[scene]),
    ])
  ) as Record<ThemeScene, ThemeSceneAsset>;

  const versionRaw = raw.version;
  const version =
    typeof versionRaw === 'number' && Number.isFinite(versionRaw) && versionRaw > 0
      ? versionRaw
      : 1;

  return {
    id,
    label: stringValue(raw.label) ?? stringValue(entry.label) ?? id,
    tagline: stringValue(raw.tagline) ?? stringValue(entry.tagline),
    version,
    preview:
      resolveAssetUrl(stringValue(raw.preview), baseUrl) ??
      resolveAssetUrl(stringValue(entry.preview), THEME_INDEX_URL) ??
      FOREST_THEME.preview,
    palette: normalizePalette(raw.palette),
    scenes,
    map: raw.map
      ? normalizeSceneAsset(raw.map, baseUrl, FOREST_THEME.scenes.forest)
      : undefined,
    picker: raw.picker
      ? normalizeSceneAsset(raw.picker, baseUrl, scenes.forest)
      : undefined,
    stations: normalizeArtMap(raw.stations, baseUrl),
    lessons: normalizeArtMap(raw.lessons, baseUrl),
  };
}

export function normalizeThemeIndex(raw: unknown): ThemeIndex {
  if (!isRecord(raw) || !Array.isArray(raw.themes)) {
    return DEFAULT_THEME_INDEX;
  }

  const themes: ThemeIndexEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw.themes) {
    if (!isRecord(item)) continue;
    const id = stringValue(item.id);
    const manifest = resolveAssetUrl(stringValue(item.manifest), THEME_INDEX_URL);
    if (!id || !manifest || seen.has(id)) continue;
    seen.add(id);
    themes.push({
      id,
      label: stringValue(item.label) ?? id,
      tagline: stringValue(item.tagline),
      preview: resolveAssetUrl(stringValue(item.preview), THEME_INDEX_URL),
      manifest,
    });
  }

  if (!seen.has(DEFAULT_THEME_ID)) {
    themes.unshift(DEFAULT_THEME_INDEX.themes[0]);
    seen.add(DEFAULT_THEME_ID);
  }

  if (themes.length === 0) return DEFAULT_THEME_INDEX;

  const requestedDefault = stringValue(raw.defaultTheme);
  const defaultTheme =
    requestedDefault && seen.has(requestedDefault) ? requestedDefault : DEFAULT_THEME_ID;

  return { defaultTheme, themes };
}

export async function fetchThemeIndex(): Promise<ThemeIndex> {
  const response = await fetch(THEME_INDEX_URL, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`Theme index returned HTTP ${response.status}`);
  }
  return normalizeThemeIndex(await response.json());
}

export async function fetchTheme(entry: ThemeIndexEntry): Promise<ThemeDefinition> {
  const response = await fetch(entry.manifest, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`Theme "${entry.id}" returned HTTP ${response.status}`);
  }
  return normalizeThemeManifest(await response.json(), entry);
}

export function resolveThemeId(themeId: string, themes: ThemeIndexEntry[]): string {
  const trimmed = themeId.trim();
  if (trimmed && themes.some((theme) => theme.id === trimmed)) return trimmed;
  return themes.some((theme) => theme.id === DEFAULT_THEME_ID)
    ? DEFAULT_THEME_ID
    : themes[0]?.id ?? DEFAULT_THEME_ID;
}
