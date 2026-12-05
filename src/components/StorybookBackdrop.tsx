import React, { useEffect, useRef, useState } from 'react';
import { FOREST_THEME } from '../theme/defaultTheme';
import { useTheme } from '../theme/ThemeContext';
import { THEME_SCENES, type ThemeDefinition, type ThemeScene } from '../theme/types';

export type StoryScene = ThemeScene;

interface StorybookBackdropProps {
  scene: StoryScene;
  quiet?: boolean;
}

const SCENE_LABEL: Record<StoryScene, string> = {
  meadow: 'Солнечный луг',
  forest: 'Лесная библиотека',
  town: 'Городок слов',
  castle: 'Замок чтения',
  parent: 'Тихий кабинет',
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function getPreferredAssetUrl(scene: StoryScene, theme: ThemeDefinition): string {
  const asset = theme.scenes[scene] ?? FOREST_THEME.scenes[scene];
  const isMobile =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(max-width: 640px)').matches;
  return isMobile ? asset.mobile ?? asset.desktop : asset.desktop;
}

export const StorybookBackdrop: React.FC<StorybookBackdropProps> = ({ scene, quiet = false }) => {
  const { theme } = useTheme();
  const [activeScene, setActiveScene] = useState<StoryScene>(scene);
  const [leavingScene, setLeavingScene] = useState<StoryScene | null>(null);
  const [incomingLoaded, setIncomingLoaded] = useState<boolean>(true);
  const [failedSceneUrl, setFailedSceneUrl] = useState<string | null>(null);
  const preloadedUrlsRef = useRef<Set<string>>(new Set());
  const preloadHoldersRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const incomingImgRef = useRef<HTMLImageElement | null>(null);

  // Switch active scene cleanly with an underlay so transitions never flash white.
  useEffect(() => {
    if (scene === activeScene) return;

    const targetUrl = getPreferredAssetUrl(scene, theme);
    const alreadyCached = preloadedUrlsRef.current.has(targetUrl);

    setLeavingScene(activeScene);
    setActiveScene(scene);
    setIncomingLoaded(alreadyCached);
  }, [scene, activeScene, theme]);

  // Ensure cached <img> elements (e.g. from browser cache) resolve immediately if onLoad fired before mount.
  useEffect(() => {
    const img = incomingImgRef.current;
    if (!img) return;
    if (img.complete && img.naturalWidth > 0) {
      const currentSrc = img.currentSrc || getPreferredAssetUrl(activeScene, theme);
      preloadedUrlsRef.current.add(currentSrc);
      setIncomingLoaded(true);
    }
  }, [activeScene, theme]);

  useEffect(() => {
    setFailedSceneUrl(null);
  }, [theme.id]);

  // Clear the previous scene layer once the incoming crossfade completes.
  useEffect(() => {
    if (!leavingScene || !incomingLoaded) return;

    const instant = quiet || prefersReducedMotion();
    const timer = window.setTimeout(() => {
      setLeavingScene(null);
    }, instant ? 40 : 950);

    return () => window.clearTimeout(timer);
  }, [leavingScene, incomingLoaded, quiet]);

  // Preload the remaining scenes of the active theme during browser idle time.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const preloadOthers = () => {
      for (const candidate of THEME_SCENES) {
        if (candidate === activeScene) continue;
        const url = getPreferredAssetUrl(candidate, theme);
        if (preloadedUrlsRef.current.has(url) || preloadHoldersRef.current.has(url)) continue;
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          preloadedUrlsRef.current.add(url);
        };
        img.src = url;
        preloadHoldersRef.current.set(url, img);
      }
    };

    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof winWithIdle.requestIdleCallback === 'function') {
      const idleId = winWithIdle.requestIdleCallback(preloadOthers, { timeout: 1500 });
      return () => {
        if (typeof winWithIdle.cancelIdleCallback === 'function') {
          winWithIdle.cancelIdleCallback(idleId);
        }
      };
    }

    const timeoutId = window.setTimeout(preloadOthers, 900);
    return () => window.clearTimeout(timeoutId);
  }, [activeScene, theme]);

  const handleIncomingLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    const loadedSrc = img.currentSrc || getPreferredAssetUrl(activeScene, theme);
    preloadedUrlsRef.current.add(loadedSrc);
    setIncomingLoaded(true);
  };

  const activeThemeAsset = theme.scenes[activeScene] ?? FOREST_THEME.scenes[activeScene];
  const activeAssets =
    failedSceneUrl && activeThemeAsset.desktop === failedSceneUrl
      ? FOREST_THEME.scenes[activeScene]
      : activeThemeAsset;
  const leavingAssets =
    leavingScene && leavingScene !== activeScene
      ? theme.scenes[leavingScene] ?? FOREST_THEME.scenes[leavingScene]
      : null;
  const incomingStateClass = incomingLoaded ? 'is-ready' : 'is-waiting';

  return (
    <div
      className={`playful-backdrop storybook-backdrop ${quiet ? 'storybook-quiet' : ''}`}
      data-scene={activeScene}
      data-theme={theme.id}
      aria-hidden="true"
      data-scene-label={SCENE_LABEL[activeScene]}
    >
      {leavingAssets && (
        <picture
          key={`leaving-${leavingScene}`}
          className="storybook-scene-layer storybook-scene-layer--leaving"
          data-scene-layer={leavingScene}
        >
          <source
            media="(max-width: 640px)"
            srcSet={leavingAssets.mobile ?? leavingAssets.desktop}
            type="image/webp"
          />
          <img
            className="storybook-scene-image storybook-scene-image--underlay"
            src={leavingAssets.desktop}
            alt=""
            decoding="async"
            loading="eager"
          />
        </picture>
      )}
      <picture
        key={`active-${activeScene}`}
        className={`storybook-scene-layer storybook-scene-layer--active ${incomingStateClass}`}
        data-scene-layer={activeScene}
      >
        <source
          media="(max-width: 640px)"
          srcSet={activeAssets.mobile ?? activeAssets.desktop}
          type="image/webp"
        />
        <img
          ref={incomingImgRef}
          className={`storybook-scene-image ${incomingStateClass}`}
          src={activeAssets.desktop}
          alt=""
          decoding="async"
          loading="eager"
          fetchPriority="high"
          onLoad={handleIncomingLoad}
          onError={() => setFailedSceneUrl(activeAssets.desktop)}
        />
      </picture>
      <div className="storybook-scene-veil" />
      <div className="storybook-particles">
        <span className="story-particle p1" />
        <span className="story-particle p2" />
        <span className="story-particle p3" />
        <span className="story-particle p4" />
        <span className="story-particle p5" />
        <span className="story-particle p6" />
      </div>
    </div>
  );
};
