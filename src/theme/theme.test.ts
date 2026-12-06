import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_THEME_ID, DEFAULT_THEME_INDEX, FOREST_THEME } from './defaultTheme';
import {
  normalizeThemeIndex,
  normalizeThemeManifest,
  resolveAssetUrl,
  resolveThemeId,
} from './loader';

test('forest theme JSON stays in sync with the built-in default', () => {
  const raw = JSON.parse(
    readFileSync(
      fileURLToPath(new URL('../../public/themes/forest/theme.json', import.meta.url)),
      'utf8'
    )
  ) as unknown;
  const theme = normalizeThemeManifest(raw, DEFAULT_THEME_INDEX.themes[0]);

  assert.equal(theme.id, DEFAULT_THEME_ID);
  assert.deepEqual(theme.scenes, FOREST_THEME.scenes);
  assert.deepEqual(theme.palette, FOREST_THEME.palette);
  assert.deepEqual(theme.picker, FOREST_THEME.picker);
});

test('theme manifest resolves relative assets and falls back to forest scenes', () => {
  const theme = normalizeThemeManifest(
    {
      id: 'heroes',
      label: 'Город героев',
      tagline: 'Крыши и плащи',
      picker: { desktop: 'scenes/meadow.webp' },
      scenes: {
        meadow: { desktop: 'scenes/meadow.webp', mobile: 'scenes/meadow-mobile.webp' },
      },
      stations: {
        warmup: 'stations/warmup.webp',
        level_0: { src: 'stations/level_0.webp', scaleClass: 'scale-[1.1]' },
      },
    },
    {
      id: 'heroes',
      label: 'Город героев',
      manifest: '/themes/heroes/theme.json',
    }
  );

  assert.equal(theme.scenes.meadow.desktop, '/themes/heroes/scenes/meadow.webp');
  assert.equal(theme.scenes.meadow.mobile, '/themes/heroes/scenes/meadow-mobile.webp');
  assert.equal(theme.picker?.desktop, '/themes/heroes/scenes/meadow.webp');
  assert.deepEqual(theme.scenes.forest, FOREST_THEME.scenes.forest);
  assert.equal(theme.stations?.warmup?.src, '/themes/heroes/stations/warmup.webp');
  assert.equal(theme.stations?.level_0?.scaleClass, 'scale-[1.1]');
});

test('theme index always keeps forest as a selectable fallback', () => {
  const index = normalizeThemeIndex({
    defaultTheme: 'heroes',
    themes: [
      {
        id: 'heroes',
        label: 'Город героев',
        manifest: 'heroes/theme.json',
      },
      {
        id: 'broken',
        label: 'Без манифеста',
      },
    ],
  });

  assert.equal(index.defaultTheme, 'heroes');
  assert.deepEqual(
    index.themes.map((entry) => entry.id),
    ['forest', 'heroes']
  );
  assert.equal(index.themes[1].manifest, '/themes/heroes/theme.json');
  assert.equal(resolveThemeId('unknown', index.themes), DEFAULT_THEME_ID);
  assert.equal(resolveThemeId('heroes', index.themes), 'heroes');
});

test('invalid theme manifest is rejected', () => {
  assert.throws(() =>
    normalizeThemeManifest(null, {
      id: 'broken',
      label: 'Broken',
      manifest: '/themes/broken/theme.json',
    })
  );
});

test('resolveAssetUrl keeps absolute URLs and resolves relative paths', () => {
  assert.equal(resolveAssetUrl('/themes/heroes/preview.webp', '/themes/heroes/theme.json'), '/themes/heroes/preview.webp');
  assert.equal(
    resolveAssetUrl('preview.webp', '/themes/heroes/theme.json'),
    '/themes/heroes/preview.webp'
  );
  assert.equal(
    resolveAssetUrl('https://cdn.example.com/preview.webp', '/themes/heroes/theme.json'),
    'https://cdn.example.com/preview.webp'
  );
});

test('lesson picker background comes from the active theme, not a hardcoded scene', () => {
  const source = readFileSync(
    fileURLToPath(new URL('../components/LessonPickerView.tsx', import.meta.url)),
    'utf8'
  );

  assert.doesNotMatch(source, /fairytale_glade_backdrop/);
  assert.match(source, /activeTheme\.picker/);
  assert.match(source, /activeTheme\.scenes\[pickerScene\]/);
});

test('every theme listed in public index has a valid manifest and existing assets', () => {
  const rootDir = fileURLToPath(new URL('../..', import.meta.url));
  const publicDir = path.join(rootDir, 'public');
  const indexRaw = JSON.parse(
    readFileSync(path.join(publicDir, 'themes/index.json'), 'utf8')
  ) as unknown;
  const index = normalizeThemeIndex(indexRaw);

  assert.deepEqual(
    index.themes.map((entry) => entry.id),
    ['forest', 'heroes', 'kingdom']
  );

  const checkAssetPath = (assetUrl: string | undefined, label: string) => {
    if (!assetUrl || /^https?:\/\//i.test(assetUrl)) return;
    const rel = assetUrl.replace(/^\//, '');
    const candidate = rel.startsWith('src/')
      ? path.join(rootDir, rel)
      : path.join(publicDir, rel);
    assert.ok(existsSync(candidate), `Missing theme asset for ${label}: ${assetUrl}`);
  };

  for (const entry of index.themes) {
    checkAssetPath(entry.preview, `${entry.id}.index.preview`);
    const manifestPath = path.join(publicDir, entry.manifest.replace(/^\//, ''));
    const manifestRaw = JSON.parse(readFileSync(manifestPath, 'utf8')) as unknown;
    const theme = normalizeThemeManifest(manifestRaw, entry);
    assert.equal(theme.id, entry.id);
    checkAssetPath(theme.preview, `${entry.id}.preview`);
    for (const [sceneName, sceneAsset] of Object.entries(theme.scenes)) {
      assert.ok(sceneAsset.desktop);
      checkAssetPath(sceneAsset.desktop, `${entry.id}.scenes.${sceneName}.desktop`);
      checkAssetPath(sceneAsset.mobile, `${entry.id}.scenes.${sceneName}.mobile`);
    }
    if (theme.map) {
      assert.ok(theme.map.desktop);
      checkAssetPath(theme.map.desktop, `${entry.id}.map.desktop`);
      checkAssetPath(theme.map.mobile, `${entry.id}.map.mobile`);
    }
    if (theme.picker) {
      assert.ok(theme.picker.desktop);
      checkAssetPath(theme.picker.desktop, `${entry.id}.picker.desktop`);
      checkAssetPath(theme.picker.mobile, `${entry.id}.picker.mobile`);
    }
    if (theme.stations) {
      for (const [stationId, stationAsset] of Object.entries(theme.stations)) {
        checkAssetPath(stationAsset?.src, `${entry.id}.stations.${stationId}`);
      }
    }
    if (theme.lessons) {
      for (const [lessonId, lessonAsset] of Object.entries(theme.lessons)) {
        checkAssetPath(lessonAsset?.src, `${entry.id}.lessons.${lessonId}`);
      }
    }
    if (entry.id === 'heroes') {
      assert.equal(theme.map?.desktop, '/themes/heroes/map.webp');
    }
    if (entry.id === 'kingdom') {
      assert.ok(theme.stations?.warmup?.src.endsWith('.webp'));
      assert.ok(theme.stations?.level_0?.src.endsWith('.webp'));
      assert.ok(theme.stations?.level_1?.src.endsWith('.webp'));
      assert.ok(theme.stations?.level_2?.src.endsWith('.webp'));
      assert.ok(theme.stations?.level_3?.src.endsWith('.webp'));
      assert.ok(theme.stations?.level_4?.src.endsWith('.webp'));
      assert.ok(theme.stations?.level_5?.src.endsWith('.webp'));
      assert.equal(theme.map?.desktop, '/themes/kingdom/map.webp');
    }
  }
});
