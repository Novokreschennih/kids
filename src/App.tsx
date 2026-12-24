import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Gamepad2, Lock, Map, Play, Volume2 } from 'lucide-react';
import { CompanionPet } from './components/CompanionPet';
import { ConfettiBurst, triggerCelebration } from './components/ConfettiBurst';
import { InstallPrompt } from './components/InstallPrompt';
import { JourneyMapView } from './components/JourneyMapView';
import { LessonRunnerView } from './components/LessonRunnerView';
import { ParentGateModal } from './components/ParentGateModal';
import { PrimerCourseView } from './components/PrimerCourseView';
import { AdventureView } from './components/AdventureView';
import { StorybookBackdrop, type StoryScene } from './components/StorybookBackdrop';
import { WordAlbumView } from './components/WordAlbumView';
import { ADVENTURE_LEVEL_COUNT } from './engine/adventure';
import { WORDS } from './engine/curriculum';
import { LessonNumber } from './engine/lessons';
import {
  awardStepXp,
  completeAdventureLevel,
  completeLearnerLevel,
  completePrimerLesson,
  createInitialLearnerState,
  createSeededLearnerState,
  ErrorPatternId,
  getTodayDateKey,
  LearnerState,
  recordPracticeAttempt,
  STEP_XP,
  updatePrimerStep,
} from './engine/mastery';
import {
  applyMusicSettings,
  clampMusicVolume,
  initMusicOnUserGesture,
  setMusicScene,
} from './utils/audioDirector';
import {
  getAudioInitState,
  initAudioOnUserGesture,
  isAudioInitialized,
  playUiChime,
  setUiSoundsEnabled,
  subscribeAudioInit,
  subscribeSpeechStatus,
} from './utils/speech';
import { scrollPageToTop } from './utils/scroll';
import { markLetterPilotMastered } from './engine/letterMastery';
import { ThemePicker } from './theme/ThemePicker';
import { RotateDeviceHint } from './components/RotateDeviceHint';
import { ThemeProvider, useThemeController } from './theme/ThemeContext';
import { clearSpeechCache } from './utils/speechCache';
import { loadLearnerState, saveLearnerState } from './utils/storage';

const NAME_AUDIO_CACHE_CLEARED_KEY = 'slogomir_name_audio_cache_cleared_v1';

const ParentCabinetView = lazy(() =>
  import('./components/ParentCabinetView').then((module) => ({
    default: module.ParentCabinetView,
  }))
);

const PartnerProgramView = lazy(() =>
  import('./components/PartnerProgramView').then((module) => ({
    default: module.PartnerProgramView,
  }))
);

type ActiveTab = 'map' | 'primer' | 'adventure' | 'lesson' | 'album' | 'parent';

export default function App() {
  const [state, setState] = useState<LearnerState>(() => loadLearnerState());
  const [showPartnerProgram] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.pathname.replace(/\/+$/, '') === '/partners' ||
      new URLSearchParams(window.location.search).get('view') === 'partners'
    );
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === 'primer') {
        return 'primer';
      }
      if (params.get('autostart') === 'adventure') {
        return 'adventure';
      }
      if (params.get('autostart') === '1') {
        return 'lesson';
      }
    }
    return 'map';
  });
  const [primerInitialLesson, setPrimerInitialLesson] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = Number(new URLSearchParams(window.location.search).get('primerLesson'));
    return Number.isInteger(raw) && raw >= 1 && raw <= 40 ? raw : null;
  });
  const [adventureInitialLevel, setAdventureInitialLevel] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = Number(new URLSearchParams(window.location.search).get('adventureLevel'));
    return Number.isInteger(raw) && raw >= 1 && raw <= ADVENTURE_LEVEL_COUNT ? raw : null;
  });
  const [activeLevel, setActiveLevel] = useState<number>(() => loadLearnerState().currentLevel);
  const [lessonStep, setLessonStep] = useState<'picker' | 'active'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'active';
      }
    }
    return 'picker';
  });
  const [selectedLessonByLevel, setSelectedLessonByLevel] = useState<Record<number, LessonNumber>>({});
  const [completedLessonsByLevel, setCompletedLessonsByLevel] = useState<Record<number, LessonNumber[]>>({});
  const [isWarmupMode, setIsWarmupMode] = useState(false);
  const [parentUnlocked, setParentUnlocked] = useState(false);
  const [showParentGate, setShowParentGate] = useState(false);
  const [parentInitialTab, setParentInitialTab] = useState<'analytics' | 'curriculum' | 'printables' | 'privacy' | 'pro'>(
    'analytics'
  );
  const [purchaseIntent, setPurchaseIntent] = useState<'pro' | 'family' | null>(() => {
    if (typeof window === 'undefined') return null;
    const intent = new URLSearchParams(window.location.search).get('intent');
    return intent === 'pro' || intent === 'family' ? intent : null;
  });
  const [hasLocalAudioClips, setHasLocalAudioClips] = useState(false);
  const [voiceResetToken, setVoiceResetToken] = useState(0);
  const [albumConfetti, setAlbumConfetti] = useState(false);
  const [albumBanner, setAlbumBanner] = useState(false);
  const [spokenPhrase, setSpokenPhrase] = useState<string | null>(null);
  const [audioInitState, setAudioInitState] = useState(() => getAudioInitState());
  const [celebrationTick, setCelebrationTick] = useState(0);
  const prevWordsCountRef = useRef(state.unlockedWords.length);

  const handleThemeChange = useCallback((themeId: string) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, themeId },
    }));
  }, []);
  const themeController = useThemeController(state.settings.themeId, handleThemeChange);
  const { theme } = themeController;

  useEffect(() => {
    saveLearnerState(state);
  }, [state]);

  useEffect(() => {
    setUiSoundsEnabled(state.settings.uiSoundsEnabled);
  }, [state.settings.uiSoundsEnabled]);

  useEffect(() => {
    applyMusicSettings({
      enabled: state.settings.musicEnabled,
      volume: state.settings.musicVolume,
    });
  }, [state.settings.musicEnabled, state.settings.musicVolume]);

  useEffect(() => {
    const musicScene =
      state.settings.musicEnabled && (activeTab === 'map' || activeTab === 'album')
        ? activeTab
        : null;
    setMusicScene(musicScene);
  }, [activeTab, state.settings.musicEnabled]);

  // The app no longer generates name audio. Remove the old IndexedDB cache once.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (window.localStorage.getItem(NAME_AUDIO_CACHE_CLEARED_KEY)) return;
    } catch {
      // If storage is unavailable, skip the one-time migration.
      return;
    }
    void clearSpeechCache().finally(() => {
      try {
        window.localStorage.setItem(NAME_AUDIO_CACHE_CLEARED_KEY, '1');
      } catch {
        // Ignore storage errors.
      }
    });
  }, []);

  useEffect(() => {
    scrollPageToTop();
  }, [activeTab, activeLevel, lessonStep, isWarmupMode]);

  useEffect(() => {
    const unsubSpeech = subscribeSpeechStatus((text) => setSpokenPhrase(text));
    const unsubInit = subscribeAudioInit((nextState) => setAudioInitState(nextState));
    return () => {
      unsubSpeech();
      unsubInit();
    };
  }, []);

  // Explicit audio initialization upon first user interaction in any component to comply with browser autoplay policies
  useEffect(() => {
    if (typeof window === 'undefined' || isAudioInitialized()) return;

    const cleanup = () => {
      window.removeEventListener('pointerdown', handleFirstInteraction, true);
      window.removeEventListener('touchstart', handleFirstInteraction, true);
      window.removeEventListener('keydown', handleFirstInteraction, true);
      window.removeEventListener('click', handleFirstInteraction, true);
    };

    const handleFirstInteraction = () => {
      void initMusicOnUserGesture();
      if (isAudioInitialized()) {
        cleanup();
        return;
      }
      void initAudioOnUserGesture().then((nextState) => {
        if (nextState === 'ready') {
          cleanup();
        }
      });
    };

    window.addEventListener('pointerdown', handleFirstInteraction, { capture: true, passive: true });
    window.addEventListener('touchstart', handleFirstInteraction, { capture: true, passive: true });
    window.addEventListener('keydown', handleFirstInteraction, { capture: true, passive: true });
    window.addEventListener('click', handleFirstInteraction, { capture: true, passive: true });

    return cleanup;
  }, []);

  useEffect(() => {
    const prevCount = prevWordsCountRef.current;
    const nextCount = state.unlockedWords.length;
    if (prevCount < WORDS.length && nextCount >= WORDS.length) {
      setAlbumConfetti(true);
      setAlbumBanner(true);
      setCelebrationTick((t) => t + 1);
      if (isAudioInitialized()) {
        playUiChime('celebrate');
      }
    }
    prevWordsCountRef.current = nextCount;
  }, [state.unlockedWords.length, state.settings.soundEnabled]);

  useEffect(() => {
    if (!purchaseIntent) return;
    setParentInitialTab('pro');
    setShowParentGate(true);
  }, [purchaseIntent]);

  const handleOpenParent = (targetTab?: 'analytics' | 'curriculum' | 'printables' | 'privacy' | 'pro') => {
    const resolvedTab = targetTab ?? (purchaseIntent ? 'pro' : 'analytics');
    setParentInitialTab(resolvedTab);
    if (parentUnlocked) {
      scrollPageToTop();
      setActiveTab('parent');
    } else {
      setShowParentGate(true);
    }
  };

  const handleStartLevel = (levelId: number) => {
    if (!isAudioInitialized()) {
      void initAudioOnUserGesture();
    }
    playUiChime('tap');
    setIsWarmupMode(false);
    setActiveLevel(levelId);
    setLessonStep('picker');
    setState((prev) => ({
      ...prev,
      currentLevel: levelId,
    }));
    scrollPageToTop();
    setActiveTab('lesson');
  };

  const handleStartWarmup = () => {
    if (!isAudioInitialized()) {
      void initAudioOnUserGesture();
    }
    playUiChime('tap');
    setIsWarmupMode(true);
    setLessonStep('active');
    scrollPageToTop();
    setActiveTab('lesson');
  };

  const handleAttempt = (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    errorPattern?: ErrorPatternId;
    unlockedWord?: string;
  }) => {
    if (!isAudioInitialized()) {
      void initAudioOnUserGesture();
    }
    if (params.isCorrect) {
      const isNewWordCollected =
        Boolean(params.unlockedWord) && !state.unlockedWords.includes(params.unlockedWord!);
      triggerCelebration();
      setCelebrationTick((t) => t + 1);
      playUiChime(isNewWordCollected ? 'celebrate' : 'success');
    }
    setState((prev) => {
      const recorded = recordPracticeAttempt(prev, params);
      return params.isCorrect ? awardStepXp(recorded, STEP_XP) : recorded;
    });
  };

  const handleStoryComplete = (storyId: string) => {
    setState((prev) => {
      if (prev.completedStoryIds.includes(storyId)) return prev;
      return {
        ...prev,
        completedStoryIds: [...prev.completedStoryIds, storyId],
      };
    });
  };

  const handleOpenPrimerCourse = (lessonNumber: number | null = null) => {
    if (!isAudioInitialized()) {
      void initAudioOnUserGesture();
    }
    playUiChime('tap');
    setPrimerInitialLesson(lessonNumber);
    scrollPageToTop();
    setActiveTab('primer');
  };

  const handleCompletePrimerLesson = (lessonNumber: number) => {
    triggerCelebration();
    setCelebrationTick((t) => t + 1);
    setState((prev) => completePrimerLesson(prev, lessonNumber));
  };

  const handleOpenAdventure = (levelNumber: number | null = null) => {
    if (!isAudioInitialized()) {
      void initAudioOnUserGesture();
    }
    playUiChime('tap');
    setAdventureInitialLevel(levelNumber);
    scrollPageToTop();
    setActiveTab('adventure');
  };

  const handleCompleteAdventureLevel = (
    levelNumber: number,
    result: {
      stars: number;
      acorns: number;
      mistakes: number;
      review?: Parameters<typeof completeAdventureLevel>[2]['review'];
    }
  ) => {
    triggerCelebration();
    setCelebrationTick((t) => t + 1);
    setState((prev) =>
      completeAdventureLevel(prev, levelNumber, {
        stars: result.stars,
        acorns: result.acorns,
        review: result.review,
      })
    );
  };

  const handleUpdatePrimerStep = (lessonNumber: number, stepIndex: number) => {
    setState((prev) => updatePrimerStep(prev, lessonNumber, stepIndex));
  };

  const handleCompleteSession = (params: {
    hadAttempts: boolean;
    levelId: number;
    levelCompleted: boolean;
  }) => {
    if (!params.hadAttempts) return;
    setState((prev) => {
      const next = {
        ...prev,
        totalSessionsCompleted: prev.totalSessionsCompleted + 1,
        minutesPracticedToday: prev.minutesPracticedToday + 5,
        lastPracticeDate: getTodayDateKey(),
      };
      return params.levelCompleted ? completeLearnerLevel(next, params.levelId) : next;
    });
  };

  const handleToggleSetting = (key: 'dyslexiaMode' | 'highContrast' | 'soundEnabled') => {
    if (key === 'soundEnabled' && !state.settings.soundEnabled && !isAudioInitialized()) {
      void initAudioOnUserGesture();
    }
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        [key]: !prev.settings[key],
      },
    }));
  };

  const handleToggleUiSounds = () => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        uiSoundsEnabled: !prev.settings.uiSoundsEnabled,
      },
    }));
  };

  const handleToggleMusic = () => {
    const enabling = !state.settings.musicEnabled;
    if (enabling) {
      void initMusicOnUserGesture();
      if (!isAudioInitialized()) {
        void initAudioOnUserGesture();
      }
    }
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        musicEnabled: !prev.settings.musicEnabled,
      },
    }));
  };

  const handleUpdateMusicVolume = (volume: number) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        musicVolume: clampMusicVolume(volume),
      },
    }));
  };

  const storyScene: StoryScene =
    activeTab === 'parent'
      ? 'parent'
      : activeTab === 'adventure'
        ? 'forest'
        : activeTab === 'map'
        ? activeLevel >= 5
          ? 'castle'
          : activeLevel >= 3
            ? 'town'
            : 'forest'
        : activeLevel >= 5
          ? 'castle'
          : activeLevel >= 3
            ? 'town'
            : activeLevel >= 1
              ? 'forest'
              : 'meadow';

  const hideChildChrome = !['parent', 'album'].includes(activeTab);
  const rootClasses = [
    'min-h-screen flex flex-col text-slate-900 relative overflow-x-clip',
    state.settings.dyslexiaMode ? 'dyslexia-mode' : '',
    state.settings.highContrast ? 'high-contrast-mode' : '',
    state.settings.quietAnimations ? 'quiet-animations' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (showPartnerProgram) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-violet-50 px-4 text-sm font-semibold text-slate-600">
            Загружаем страницу для партнёров…
          </div>
        }
      >
        <PartnerProgramView onBack={() => window.location.assign('/')} />
      </Suspense>
    );
  }

  return (
    <ThemeProvider value={themeController}>
      <div
        className={rootClasses}
        data-tab={activeTab}
        data-audio-state={audioInitState}
        data-theme={theme.id}
        style={themeController.cssVariables}
      >
      <StorybookBackdrop scene={storyScene} quiet={state.settings.quietAnimations} />
      {hideChildChrome && <RotateDeviceHint />}

      <ConfettiBurst listenGlobal active={albumConfetti} onComplete={() => setAlbumConfetti(false)} />
      {/* Strict 3-Zone Top Bar Contract (only adult/album areas; child screens are fullscreen) */}
      {!hideChildChrome && (
      <header className="no-print bg-[#FDFBF6]/92 backdrop-blur-md border-b-2 border-[#E6D3AF] sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => {
              scrollPageToTop();
              setActiveTab('map');
            }}
            aria-label="Слогомир — на карту"
            aria-current={activeTab === 'map' ? 'page' : undefined}
            className="font-display text-lg sm:text-2xl font-black tracking-tight text-sky-800 hover:text-sky-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Слогомир
          </button>

          {/* Zone 2: concise nav links. The wordmark returns to the map on phones. */}
          <nav aria-label="Основная навигация" className="flex items-center gap-1.5 sm:gap-7">
            <button
              type="button"
              onClick={() => {
                scrollPageToTop();
                setActiveTab('map');
              }}
              className={`hidden sm:inline-flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer py-2 border-b-2 ${
                activeTab === 'map'
                  ? 'text-sky-800 border-sky-500'
                  : 'text-slate-600 border-transparent hover:text-sky-700'
              }`}
            >
              <Map className="w-3.5 h-3.5 sm:w-4 sm:h-4 hidden sm:inline" />
              Карта
            </button>

            <button
              type="button"
              onClick={() => handleOpenPrimerCourse(null)}
              data-testid="nav-primer-btn"
              className={`inline-flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer py-2 border-b-2 ${
                activeTab === 'primer'
                  ? 'text-sky-800 border-sky-500'
                  : 'text-slate-600 border-transparent hover:text-sky-700'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 hidden sm:inline" />
              Букварь
            </button>

            <button
              type="button"
              onClick={() => handleOpenAdventure(null)}
              data-testid="nav-adventure-btn"
              className={`inline-flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer py-2 border-b-2 ${
                activeTab === 'adventure'
                  ? 'text-sky-800 border-sky-500'
                  : 'text-slate-600 border-transparent hover:text-sky-700'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 hidden sm:inline" />
              <span className="sm:hidden">Игра</span>
              <span className="hidden sm:inline">Приключение</span>
            </button>

            <button
              type="button"
              onClick={() => {
                scrollPageToTop();
                setActiveTab('album');
              }}
              className={`inline-flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer py-2 border-b-2 ${
                activeTab === 'album'
                  ? 'text-sky-800 border-sky-500'
                  : 'text-slate-600 border-transparent hover:text-sky-700'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 hidden sm:inline" />
              Альбом
            </button>

            <button
              type="button"
              onClick={() => handleOpenParent()}
              aria-label="Родителям"
              title="Родителям"
              className={`inline-flex min-h-11 min-w-11 sm:min-w-0 items-center justify-center gap-1.5 px-2 sm:px-0 text-[11px] sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer py-2 border-b-2 ${
                activeTab === 'parent'
                  ? 'text-sky-800 border-sky-500'
                  : 'text-slate-500 border-transparent hover:text-sky-700'
              }`}
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Родителям</span>
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="hidden sm:flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleStartLevel(activeLevel)}
              className="btn-toy inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 text-white text-xs font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Начать урок
            </button>
          </div>
        </div>
      </header>
      )}

      {/* Main Content */}
      <main
        className={
          hideChildChrome
            ? 'flex-1 flex flex-col w-full min-h-[100dvh]'
            : `flex-1 flex flex-col w-full mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-4 ${
                activeTab === 'parent' ? 'max-w-6xl' : 'max-w-[1440px]'
              }`
        }
      >
        {albumBanner && (
          <div
            role="status"
            data-testid="all-words-celebration"
            className="mb-5 rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="text-sm font-semibold text-emerald-950">
              Праздничный салют! Все {WORDS.length} слов уровня собраны в альбом «Я прочитал сам!»
            </div>
            <button
              type="button"
              onClick={() => {
                setAlbumBanner(false);
                setAlbumConfetti(false);
                setActiveTab('album');
              }}
              className="px-4 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 cursor-pointer"
            >
              Открыть альбом
            </button>
          </div>
        )}

        {spokenPhrase && (
          <div
            role="status"
            data-testid="speech-active-indicator"
            className={activeTab === 'lesson' || activeTab === 'primer' || activeTab === 'adventure'
              ? 'sr-only'
              : 'mb-4 inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-semibold text-sky-900'}
          >
            <Volume2 className="w-4 h-4 text-sky-600" />
            <span>Озвучивается: «{spokenPhrase}»</span>
          </div>
        )}

        {activeTab === 'album' && (
          <CompanionPet
            state={state}
            celebrateTick={celebrationTick}
            compact={false}
          />
        )}

        {activeTab === 'map' && (
          <JourneyMapView
            state={state}
            onStartLevel={handleStartLevel}
            onStartWarmup={handleStartWarmup}
            onOpenPrimerCourse={() => handleOpenPrimerCourse(null)}
            onOpenAdventure={(levelNumber) => handleOpenAdventure(levelNumber ?? null)}
            onOpenAlbum={() => {
              scrollPageToTop();
              setActiveTab('album');
            }}
          />
        )}

        {activeTab === 'primer' && (
          <PrimerCourseView
            state={state}
            initialLessonNumber={primerInitialLesson}
            onAttempt={handleAttempt}
            onCompleteLesson={handleCompletePrimerLesson}
            onUpdateStep={handleUpdatePrimerStep}
            onOpenParentCurriculum={() => handleOpenParent('curriculum')}
            onOpenAdventure={(lessonNumber) => handleOpenAdventure(lessonNumber)}
            onBackToMap={() => {
              setPrimerInitialLesson(null);
              scrollPageToTop();
              setActiveTab('map');
            }}
          />
        )}

        {activeTab === 'adventure' && (
          <AdventureView
            state={state}
            initialLevelNumber={adventureInitialLevel}
            onCompleteLevel={handleCompleteAdventureLevel}
            onOpenPrimerLesson={(lessonNumber) => handleOpenPrimerCourse(lessonNumber)}
            onBackToMap={() => {
              setAdventureInitialLevel(null);
              scrollPageToTop();
              setActiveTab('map');
            }}
          />
        )}

        {activeTab === 'lesson' && (
          <LessonRunnerView
            state={state}
            activeLevel={activeLevel}
            lessonStep={lessonStep}
            selectedLesson={selectedLessonByLevel[activeLevel] ?? 1}
            completedLessons={completedLessonsByLevel[activeLevel] ?? []}
            isWarmup={isWarmupMode}
            voiceResetToken={voiceResetToken}
            celebrationTick={celebrationTick}
            onSelectLessonStep={(nextStep) => setLessonStep(nextStep)}
            onSelectLessonNumber={(lessonNum) =>
              setSelectedLessonByLevel((prev) => ({ ...prev, [activeLevel]: lessonNum }))
            }
            onMarkLessonCompleted={(levelId, lessonNum) =>
              setCompletedLessonsByLevel((prev) => {
                const existing = prev[levelId] ?? [];
                if (existing.includes(lessonNum)) return prev;
                return { ...prev, [levelId]: [...existing, lessonNum] };
              })
            }
            onAttempt={handleAttempt}
            onUpdateLetterPilot={(letterPilot) =>
              setState((prev) => ({
                ...prev,
                letterPilot,
                letterMastery: markLetterPilotMastered(
                  prev.letterMastery,
                  letterPilot.masteredLetters
                ),
              }))
            }
            onOpenPrimerLesson={(lessonNum) => handleOpenPrimerCourse(lessonNum)}
            onStoryComplete={handleStoryComplete}
            onCompleteSession={handleCompleteSession}
            onExitToMap={() => {
              setIsWarmupMode(false);
              setLessonStep('picker');
              setActiveTab('map');
            }}
            onRecordedClipChange={setHasLocalAudioClips}
          />
        )}

        {activeTab === 'album' && (
          <WordAlbumView
            state={state}
            onGoToWords={() => handleStartLevel(3)}
            onGoToAdventure={() => {
              scrollPageToTop();
              setActiveTab('adventure');
            }}
          />
        )}

        {activeTab === 'parent' && (
          <Suspense
            fallback={
              <div className="hc-surface rounded-3xl border-2 border-slate-200 bg-white p-6 text-center text-sm font-semibold text-slate-600">
                Загружаем родительский кабинет…
              </div>
            }
          >
            <ParentCabinetView
              state={state}
              hasLocalAudioClips={hasLocalAudioClips}
              initialTab={parentInitialTab}
              onUpdateChildName={(name) => {
                setState((prev) => ({ ...prev, childName: name }));
              }}
              onUpdateDailyLimit={(minutes) =>
                setState((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, dailyLimitMinutes: minutes },
                }))
              }
              onToggleSetting={handleToggleSetting}
              onToggleUiSounds={handleToggleUiSounds}
              onToggleMusic={handleToggleMusic}
              onUpdateMusicVolume={handleUpdateMusicVolume}
              onToggleVoiceConsent={() =>
                setState((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    localVoiceConsent: !prev.settings.localVoiceConsent,
                  },
                }))
              }
              onToggleQuietAnimations={() =>
                setState((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    quietAnimations: !prev.settings.quietAnimations,
                  },
                }))
              }
              onToggleHints={() =>
                setState((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    showHints: !prev.settings.showHints,
                  },
                }))
              }
              onToggleAutoPlayLessonIntro={() =>
                setState((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    autoPlayLessonIntro: !prev.settings.autoPlayLessonIntro,
                  },
                }))
              }
              onDeleteVoiceRecordings={() => {
                setHasLocalAudioClips(false);
                setVoiceResetToken((t) => t + 1);
              }}
              onResetProgress={() => {
                const fresh = createInitialLearnerState();
                setState(fresh);
                setActiveLevel(0);
              }}
              onSeedDemoProgress={() => {
                const seeded = createSeededLearnerState();
                setState(seeded);
                setActiveLevel(seeded.currentLevel);
              }}
              onReturnToChild={() => {
                setParentUnlocked(false);
                setActiveTab('map');
              }}
            />
          </Suspense>
        )}
      </main>

      {/* Quiet Footer (adult/album only) */}
      {!hideChildChrome && (
      <footer className="no-print border-t border-[#E6D3AF]/80 bg-[#FDFBF6]/90 py-3 sm:py-3.5">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <span>Слогомир · Звуковой метод и слогослияние</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>Локальное хранение · Без рекламы в детском режиме</span>
            <a
              href="https://slogomir.ru/legal.html#offer"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-violet-700 hover:text-violet-900"
            >
              Оферта
            </a>
            <a
              href="https://slogomir.ru/legal.html#refund"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-violet-700 hover:text-violet-900"
            >
              Возврат
            </a>
            <a
              href="https://slogomir.ru/legal.html#support"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-violet-700 hover:text-violet-900"
            >
              Поддержка
            </a>
            <a href="/partners" className="font-bold text-violet-700 hover:text-violet-900">
              Партнёрам
            </a>
          </span>
        </div>
      </footer>
      )}

      {activeTab === 'map' && (
        <button
          type="button"
          onClick={() => handleOpenParent()}
          aria-label="Родителям"
          title="Родителям"
          data-testid="child-parent-lock"
          className="fixed right-3 top-3 z-40 inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#DFC99B] bg-[#FDFBF6]/90 text-slate-600 shadow-sm backdrop-blur hover:border-sky-400 hover:text-sky-700 cursor-pointer"
        >
          <Lock className="h-5 w-5" />
        </button>
      )}

      <ThemePicker />
      <InstallPrompt />

      {showParentGate && (
        <ParentGateModal
          onUnlock={() => {
            if (purchaseIntent) {
              setParentInitialTab('pro');
              setPurchaseIntent(null);
            }
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', window.location.pathname);
            }
            setParentUnlocked(true);
            setShowParentGate(false);
            setActiveTab('parent');
          }}
          onCancel={() => {
            setShowParentGate(false);
            setPurchaseIntent(null);
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', window.location.pathname);
            }
          }}
        />
      )}
      </div>
    </ThemeProvider>
  );
}
