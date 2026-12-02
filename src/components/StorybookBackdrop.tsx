import React, { useEffect, useRef, useState } from 'react';

export type StoryScene = 'meadow' | 'forest' | 'town' | 'castle' | 'parent';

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

const ALL_SCENES: StoryScene[] = ['meadow', 'forest', 'town', 'castle', 'parent'];

const SCENE_ASSETS: Record<StoryScene, { desktop: string; mobile: string }> = {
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
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function getPreferredAssetUrl(scene: StoryScene): string {
  const isMobile =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(max-width: 640px)').matches;
  return isMobile ? SCENE_ASSETS[scene].mobile : SCENE_ASSETS[scene].desktop;
}

export const StorybookBackdrop: React.FC<StorybookBackdropProps> = ({ scene, quiet = false }) => {
  const [activeScene, setActiveScene] = useState<StoryScene>(scene);
  const [leavingScene, setLeavingScene] = useState<StoryScene | null>(null);
  const [incomingLoaded, setIncomingLoaded] = useState<boolean>(true);
  const preloadedUrlsRef = useRef<Set<string>>(new Set());
  const preloadHoldersRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const incomingImgRef = useRef<HTMLImageElement | null>(null);

  // Switch active scene cleanly with an underlay so transitions never flash white.
  useEffect(() => {
    if (scene === activeScene) return;

    const targetUrl = getPreferredAssetUrl(scene);
    const alreadyCached = preloadedUrlsRef.current.has(targetUrl);

    setLeavingScene(activeScene);
    setActiveScene(scene);
    setIncomingLoaded(alreadyCached);
  }, [scene, activeScene]);

  // Ensure cached <img> elements (e.g. from browser cache) resolve immediately if onLoad fired before mount.
  useEffect(() => {
    const img = incomingImgRef.current;
    if (!img) return;
    if (img.complete && img.naturalWidth > 0) {
      const currentSrc = img.currentSrc || getPreferredAssetUrl(activeScene);
      preloadedUrlsRef.current.add(currentSrc);
      setIncomingLoaded(true);
    }
  }, [activeScene]);

  // Clear the previous scene layer once the incoming crossfade completes.
  useEffect(() => {
    if (!leavingScene || !incomingLoaded) return;

    const instant = quiet || prefersReducedMotion();
    const timer = window.setTimeout(() => {
      setLeavingScene(null);
    }, instant ? 40 : 950);

    return () => window.clearTimeout(timer);
  }, [leavingScene, incomingLoaded, quiet]);

  // Preload the remaining scenes during browser idle time for instant level/tab changes.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const preloadOthers = () => {
      for (const candidate of ALL_SCENES) {
        if (candidate === activeScene) continue;
        const url = getPreferredAssetUrl(candidate);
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
  }, [activeScene]);

  const handleIncomingLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    const loadedSrc = img.currentSrc || getPreferredAssetUrl(activeScene);
    preloadedUrlsRef.current.add(loadedSrc);
    setIncomingLoaded(true);
  };

  const activeAssets = SCENE_ASSETS[activeScene];
  const leavingAssets = leavingScene && leavingScene !== activeScene ? SCENE_ASSETS[leavingScene] : null;
  const incomingStateClass = incomingLoaded ? 'is-ready' : 'is-waiting';

  return (
    <div
      className={`playful-backdrop storybook-backdrop ${quiet ? 'storybook-quiet' : ''}`}
      data-scene={activeScene}
      aria-hidden="true"
      data-scene-label={SCENE_LABEL[activeScene]}
    >
      {leavingAssets && (
        <picture
          key={`leaving-${leavingScene}`}
          className="storybook-scene-layer storybook-scene-layer--leaving"
          data-scene-layer={leavingScene}
        >
          <source media="(max-width: 640px)" srcSet={leavingAssets.mobile} type="image/webp" />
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
        <source media="(max-width: 640px)" srcSet={activeAssets.mobile} type="image/webp" />
        <img
          ref={incomingImgRef}
          className={`storybook-scene-image ${incomingStateClass}`}
          src={activeAssets.desktop}
          alt=""
          decoding="async"
          loading="eager"
          fetchPriority="high"
          onLoad={handleIncomingLoad}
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
