import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, ChevronRight, Maximize2, Minimize2, Pause, Play, RotateCcw, Star, Volume2 } from 'lucide-react';
import {
  ADVENTURE_LEVELS,
  ADVENTURE_LEVEL_COUNT,
  computeAdventureStars,
  findAdventureGateOption,
  getAdventureGateRound,
  getAdventureGateRoundCount,
  getAdventureLevel,
  getChapterForLevel,
  isChapterFinalLevel,
  resolveAdventureSpeechSequence,
  type AdventureChoiceGate,
  type AdventureMergeGate,
  type AdventureOptionGate,
  type AdventureSpeechRole,
  type AdventureWorldPickGate,
} from '../../engine/adventure';
import {
  buildAdventureLevelWithEcho,
  type AdventureDueEcho,
  type AdventureReviewResult,
} from '../../engine/adventureReview';
import {
  ADVENTURE_SIM,
  ADVENTURE_STEP,
  answerAdventureGate,
  createAdventureLevelLayout,
  createAdventureLevelLayoutForSpec,
  createAdventureSim,
  drainAdventureEvents,
  getActiveGate,
  stepAdventureSim,
  tapAdventureMergePart,
  tapAdventureWorldOption,
  type AdventureInput,
  type AdventureSimEvent,
  type AdventureSimState,
} from '../../engine/adventureSim';
import {
  computeOwlTarget,
  createOwlFlightState,
  stepOwlFlight,
  type OwlFlightState,
} from '../../adventure/owlMotion';
import {
  clampAdventureCameraX,
  getAdventureViewMetrics,
  renderAdventureScene,
  screenToAdventureWorld,
  type AdventureParticle,
} from '../../adventure/renderAdventure';
import {
  getLocalSpeechClipPath,
  playAdventureSfx,
  playLocalSpeechSequence,
  playUiChime,
  speakRussian,
  stopActiveSpeech,
  subscribeSpeechStatus,
} from '../../utils/speech';
import { StoryIllustration } from '../StoryIllustration';
import { UmkaAvatar } from '../UmkaAvatar';
import { nextPraisePhrase } from '../../utils/praise';
import {
  getLetterIntro,
  hasSeenAdventureLetterIntro,
  markAdventureLetterIntroSeen,
} from '../../engine/letterIntros';
import { getGladeMission } from '../../engine/gladeMissions';
import { AdventureLetterIntro } from './AdventureLetterIntro';

interface AdventureRunnerViewProps {
  levelNumber: number;
  soundEnabled: boolean;
  quietAnimations: boolean;
  hasNextLevel: boolean;
  onCompleteLevel: (
    levelNumber: number,
    result: {
      stars: number;
      acorns: number;
      mistakes: number;
      review?: AdventureReviewResult;
    }
  ) => void;
  /** Задания «лесного эха», срок которых наступил на этой поляне. */
  dueEchoEntries?: readonly AdventureDueEcho[];
  /** Выйти к списку полян «Тропы Умки». */
  onExitTrail: () => void;
  /** Выйти на основную карту «Слогомира». */
  onExitToMap: () => void;
  /** Запустить поляну (повтор или следующую). */
  onPlayLevel: (levelNumber: number) => void;
  /** Следующий урок Букваря для продолжения цепочки; null — Букварь уже пройден. */
  nextPrimerLessonNumber?: number | null;
  /** Все ли 40 полян уже пройдены (для финального экрана). */
  allAdventureDone?: boolean;
  /** Перейти к следующему уроку Букваря после победы на поляне. */
  onOpenPrimerLesson?: (lessonNumber: number) => void;
}

interface RunnerUi {
  version: number;
  activeGateIndex: number;
  gateStates: Array<{
    status: 'locked' | 'solved';
    armed: boolean;
    roundIndex: number;
    mergeStep: 0 | 1 | 2;
    wrongTries: number;
    shakeId: string | null;
    shakeActive: boolean;
  }>;
  acorns: number;
  mistakes: number;
  finished: boolean;
}

function snapshotUi(sim: AdventureSimState): RunnerUi {
  return {
    version: sim.uiVersion,
    activeGateIndex: sim.activeGateIndex,
    gateStates: sim.gates.map((gate) => ({
      status: gate.status,
      armed: gate.armed,
      roundIndex: gate.roundIndex,
      mergeStep: gate.mergeStep,
      wrongTries: gate.wrongTries,
      shakeId: gate.shakeOptionId,
      shakeActive: gate.shakeT > 0,
    })),
    acorns: sim.acornsCollected,
    mistakes: sim.mistakes,
    finished: sim.finished,
  };
}

export const AdventureRunnerView: React.FC<AdventureRunnerViewProps> = ({
  levelNumber,
  soundEnabled,
  quietAnimations,
  hasNextLevel,
  onCompleteLevel,
  dueEchoEntries = [],
  onExitTrail,
  onExitToMap,
  onPlayLevel,
  nextPrimerLessonNumber = null,
  allAdventureDone = false,
  onOpenPrimerLesson,
}) => {
  // Фиксируем «лесное эхо» на старте забега: завершение поляны обновляет прогресс,
  // но не должно пересоздавать текущую симуляцию и исчезать с экрана итогов.
  const dueEchoRef = useRef<readonly AdventureDueEcho[]>(dueEchoEntries);
  const layout = useMemo(() => {
    const dueOnStart = dueEchoRef.current;
    if (dueOnStart.length === 0) return createAdventureLevelLayout(levelNumber);
    const base = getAdventureLevel(levelNumber);
    if (!base) return createAdventureLevelLayout(levelNumber);
    const dueWithSources = dueOnStart
      .map((entry) => {
        const sourceLevel = ADVENTURE_LEVELS.find(
          (level) => level.levelNumber === entry.sourceLevelNumber
        );
        const sourceGate = sourceLevel?.gates.find((gate) => gate.id === entry.sourceGateId);
        if (!sourceGate || sourceGate.kind === 'merge') return null;
        return { ...entry, sourceGate: sourceGate as AdventureOptionGate };
      })
      .filter((entry): entry is AdventureDueEcho & { sourceGate: AdventureOptionGate } => Boolean(entry));
    if (dueWithSources.length === 0) return createAdventureLevelLayout(levelNumber);
    return createAdventureLevelLayoutForSpec(buildAdventureLevelWithEcho(base, dueWithSources));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelNumber]);
  const chapter = useMemo(() => getChapterForLevel(levelNumber), [levelNumber]);
  const chapterFinal = isChapterFinalLevel(levelNumber);
  const letterIntro = useMemo(() => getLetterIntro(levelNumber), [levelNumber]);
  const gladeMission = useMemo(() => getGladeMission(levelNumber), [levelNumber]);
  const spec = layout.spec;
  const simRef = useRef<AdventureSimState | null>(null);
  if (!simRef.current) simRef.current = createAdventureSim(layout);
  const sim = simRef.current;

  const [ui, setUi] = useState<RunnerUi>(() => snapshotUi(sim));
  const [paused, setPaused] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [touchMode, setTouchMode] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [introOpen, setIntroOpen] = useState(() => !hasSeenAdventureLetterIntro(levelNumber));
  const [isFullscreen, setIsFullscreen] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const enteredFullscreenRef = useRef(false);
  const pausedRef = useRef(false);
  const introOpenRef = useRef(introOpen);
  introOpenRef.current = introOpen;

  const enterFullscreen = useCallback(async () => {
    const root = rootRef.current;
    if (!root || typeof root.requestFullscreen !== 'function' || document.fullscreenElement) {
      return false;
    }
    enteredFullscreenRef.current = true;
    try {
      await root.requestFullscreen();
      const orientation =
        typeof screen !== 'undefined'
          ? (screen.orientation as ScreenOrientation & {
              lock?: (orientation: 'landscape') => Promise<void>;
            })
          : undefined;
      if (orientation && typeof orientation.lock === 'function') {
        try {
          await orientation.lock('landscape');
        } catch {
          // Safari/iOS может отклонить блокировку — остаётся manifest + подсказка.
        }
      }
      return true;
    } catch {
      enteredFullscreenRef.current = false;
      return false;
    }
  }, []);

  const exitFullscreenIfOwned = useCallback(() => {
    if (!enteredFullscreenRef.current) return;
    enteredFullscreenRef.current = false;
    if (typeof document.exitFullscreen === 'function' && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    if (document.fullscreenElement === root) {
      exitFullscreenIfOwned();
      return;
    }
    void enterFullscreen();
  }, [enterFullscreen, exitFullscreenIfOwned]);

  const maybeEnterFullscreenForMobileGame = useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone || document.fullscreenElement) return;
    const compactPhone =
      window.matchMedia('(pointer: coarse)').matches && window.innerHeight <= 540;
    if (!compactPhone) return;
    void enterFullscreen();
  }, [enterFullscreen]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = Boolean(rootRef.current && document.fullscreenElement === rootRef.current);
      setIsFullscreen(active);
      if (!active) enteredFullscreenRef.current = false;
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      if (enteredFullscreenRef.current && document.fullscreenElement) {
        enteredFullscreenRef.current = false;
        if (typeof document.exitFullscreen === 'function') {
          void document.exitFullscreen().catch(() => {});
        }
      }
    };
  }, []);

  const closeLetterIntro = useCallback(() => {
    markAdventureLetterIntroSeen(levelNumber);
    setIntroOpen(false);
    maybeEnterFullscreenForMobileGame();
  }, [levelNumber, maybeEnterFullscreenForMobileGame]);
  const openLetterIntro = useCallback(() => {
    keysRef.current = { left: false, right: false, jumpHeld: false };
    jumpPressedRef.current = false;
    stopActiveSpeech();
    setIntroOpen(true);
  }, []);
  const highlightRef = useRef(0);
  const speakingRef = useRef(false);
  const keysRef = useRef({ left: false, right: false, jumpHeld: false });
  const jumpPressedRef = useRef(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef({ camX: layout.startX, time: 0 });
  const owlRef = useRef<OwlFlightState | null>(null);
  const particlesRef = useRef<AdventureParticle[]>([]);
  const finishedHandledRef = useRef(false);
  const wrongGateIndicesRef = useRef<Set<number>>(new Set());

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const quietRef = useRef(quietAnimations);
  quietRef.current = quietAnimations;
  const callbacksRef = useRef({
    onCompleteLevel,
    onExitTrail,
    onExitToMap,
    onPlayLevel,
    hasNextLevel,
    nextPrimerLessonNumber,
    onOpenPrimerLesson,
  });
  callbacksRef.current = {
    onCompleteLevel,
    onExitTrail,
    onExitToMap,
    onPlayLevel,
    hasNextLevel,
    nextPrimerLessonNumber,
    onOpenPrimerLesson,
  };
  highlightRef.current = highlight;

  const activeInfo = ui.activeGateIndex >= 0 ? {
    index: ui.activeGateIndex,
    gate: spec.gates[ui.activeGateIndex],
    state: ui.gateStates[ui.activeGateIndex],
    glade: layout.glades[ui.activeGateIndex],
  } : null;
  const choiceActive = Boolean(
    activeInfo && activeInfo.gate.kind === 'choice' && activeInfo.state.status === 'locked' && !ui.finished
  );
  const mergeActive = Boolean(
    activeInfo && activeInfo.gate.kind === 'merge' && activeInfo.state.status === 'locked' && !ui.finished
  );
  const worldActive = Boolean(
    activeInfo &&
      (activeInfo.gate.kind === 'bubble' || activeInfo.gate.kind === 'dweller') &&
      activeInfo.state.status === 'locked' &&
      !ui.finished
  );
  const activeChoiceGate: AdventureChoiceGate | null =
    choiceActive && activeInfo && activeInfo.gate.kind === 'choice'
      ? (activeInfo.gate as AdventureChoiceGate)
      : null;
  const activeMergeGate: AdventureMergeGate | null =
    mergeActive && activeInfo && activeInfo.gate.kind === 'merge'
      ? (activeInfo.gate as AdventureMergeGate)
      : null;
  const activeWorldGate: AdventureWorldPickGate | null =
    worldActive &&
    activeInfo &&
    (activeInfo.gate.kind === 'bubble' || activeInfo.gate.kind === 'dweller')
      ? (activeInfo.gate as AdventureWorldPickGate)
      : null;
  const activeRound =
    activeInfo && activeInfo.gate.kind !== 'merge'
      ? getAdventureGateRound(activeInfo.gate, activeInfo.state.roundIndex)
      : null;
  const activeRoundIndex = activeInfo?.state.roundIndex ?? 0;
  const worldPromptHint = activeWorldGate
    ? activeWorldGate.kind === 'bubble'
      ? touchMode
        ? 'Прыгни в нужный фонарик или нажми на него'
        : 'Прыгни в нужный фонарик или щёлкни по нему'
      : touchMode
        ? 'Остановись у нужного домика и прыгни или нажми на него'
        : 'Остановись у нужного домика и прыгни (или щёлкни по нему)'
    : '';

  const finishStars = computeAdventureStars({
    acorns: ui.acorns,
    totalAcorns: layout.totalAcorns,
    mistakes: ui.mistakes,
  });

  // ── звук и события симуляции ──
  const say = useCallback((text: string, rate = 0.9, kind: 'sentence' | 'word' = 'sentence') => {
    if (!soundEnabledRef.current) return;
    speakRussian(text, true, rate, kind);
  }, []);

  const sayAdventure = useCallback((text: string, role: AdventureSpeechRole) => {
    if (!soundEnabledRef.current) return;
    const seq = resolveAdventureSpeechSequence(text, role, (val, kind) =>
      getLocalSpeechClipPath(val, kind)
    );
    if (seq && seq.length > 0) {
      if (seq.length === 1) {
        // Одиночный клип удобно воспроизводить через speakRussian (учитывает кеш и индикатор речи).
        const kind =
          role === 'prompt'
            ? 'sentence'
            : /^[а-яё]$/i.test(text.trim())
              ? 'phoneme'
              : getLocalSpeechClipPath(text, 'word')
                ? 'word'
                : 'syllable';
        speakRussian(text, true, 0.9, kind);
      } else {
        void playLocalSpeechSequence(seq, true);
      }
      return;
    }
    speakRussian(text, true, 0.9, role === 'prompt' ? 'sentence' : 'word');
  }, []);

  const speakGatePrompt = useCallback(
    (gateIndex: number) => {
      const gate = spec.gates[gateIndex];
      if (!gate) return;
      const roundIndex = simRef.current?.gates[gateIndex]?.roundIndex ?? 0;
      if (gate.kind !== 'merge') {
        const round = getAdventureGateRound(gate, roundIndex);
        if (round.promptAudioParts && round.promptAudioParts.length > 0) {
          if (!soundEnabledRef.current) return;
          const paths = round.promptAudioParts
            .map((part) => getLocalSpeechClipPath(part.text, part.kind))
            .filter((p): p is string => Boolean(p));
          if (paths.length > 0) {
            void playLocalSpeechSequence(paths, true);
            return;
          }
        }
        sayAdventure(round.prompt, 'prompt');
        return;
      }
      sayAdventure(gate.prompt, 'prompt');
    },
    [spec, sayAdventure]
  );

  const spawnParticles = useCallback(
    (kind: 'jump' | 'land' | 'bounce' | 'acorn' | 'open' | 'finish', x: number, y: number) => {
      if (quietRef.current) return;
      const list = particlesRef.current;
      const add = (
        count: number,
        colors: readonly string[],
        vxSpread: number,
        vyMin: number,
        vyMax: number,
        sizeMin: number,
        sizeMax: number,
        lifeMin: number,
        lifeMax: number
      ) => {
        for (let i = 0; i < count; i++) {
          const t = count > 1 ? i / (count - 1) - 0.5 : 0;
          const jitter = ((i * 37) % 11) / 10 - 0.5;
          const maxLife = lifeMin + ((i * 19) % 10) / 10 * (lifeMax - lifeMin);
          list.push({
            x: x + t * 0.35 + jitter * 0.14,
            y: y + Math.abs(jitter) * 0.16,
            vx: t * vxSpread * 2 + jitter * vxSpread * 0.55,
            vy: vyMin + ((i * 23) % 10) / 10 * (vyMax - vyMin),
            life: maxLife,
            maxLife,
            size: sizeMin + ((i * 13) % 10) / 10 * (sizeMax - sizeMin),
            color: colors[i % colors.length],
          });
        }
      };

      switch (kind) {
        case 'jump':
          add(6, ['#fff6df', '#e9d8b4', '#d8f0c2'], 1.9, 0.5, 1.9, 0.08, 0.14, 0.28, 0.48);
          break;
        case 'land':
          add(5, ['#fff6df', '#e2c99d'], 2.2, 0.35, 1.4, 0.07, 0.13, 0.24, 0.4);
          break;
        case 'bounce':
          add(10, ['#ff7f72', '#ffd166', '#fff8e1'], 3.2, 1.8, 4.4, 0.09, 0.17, 0.38, 0.65);
          break;
        case 'acorn':
          add(11, ['#ffd166', '#fff3b0', '#f59e0b'], 2.8, 1.2, 3.8, 0.08, 0.15, 0.42, 0.72);
          break;
        case 'open':
          add(14, ['#6ee7b7', '#ffd166', '#93c5fd', '#fff8e1'], 3.1, 1.4, 4.8, 0.09, 0.18, 0.55, 0.95);
          break;
        case 'finish':
          add(24, ['#ffd166', '#f472b6', '#34d399', '#60a5fa', '#fb923c'], 4.2, 2.2, 6.2, 0.1, 0.2, 0.85, 1.45);
          break;
      }

      if (list.length > 90) {
        list.splice(0, list.length - 90);
      }
    },
    []
  );

  const handleEvents = useCallback(
    (events: AdventureSimEvent[]) => {
      const current = simRef.current;
      const fallbackX = current?.player.x ?? layout.startX;
      const fallbackY = current?.player.y ?? layout.groundTop;
      for (const event of events) {
        switch (event.type) {
          case 'gateArm':
            if (typeof event.gateIndex === 'number') speakGatePrompt(event.gateIndex);
            break;
          case 'jump':
            playAdventureSfx('jump');
            spawnParticles('jump', event.x ?? fallbackX, (event.y ?? fallbackY) + 0.08);
            break;
          case 'land':
            playAdventureSfx('land');
            spawnParticles('land', event.x ?? fallbackX, (event.y ?? fallbackY) + 0.06);
            break;
          case 'bounce':
            playAdventureSfx('bounce');
            spawnParticles('bounce', event.x ?? fallbackX, (event.y ?? fallbackY) + 0.65);
            break;
          case 'wrong':
            if (typeof event.gateIndex === 'number') {
              wrongGateIndicesRef.current.add(event.gateIndex);
            }
            playUiChime('gentle');
            say('Попробуй ещё раз.', 0.95);
            break;
          case 'roundClear':
          case 'correct': {
            playUiChime('success');
            const praise = nextPraisePhrase();
            if (soundEnabledRef.current) {
              const paths: string[] = [];
              if (typeof event.gateIndex === 'number') {
                const gate = layout.spec.gates[event.gateIndex];
                if (gate) {
                  let chosenText: string | null = null;
                  if (gate.kind === 'merge') {
                    chosenText = gate.result;
                  } else if (event.optionId) {
                    const chosen = findAdventureGateOption(gate, event.optionId);
                    if (chosen) chosenText = chosen.audioText;
                  }
                  if (chosenText) {
                    const chosenPaths = resolveAdventureSpeechSequence(
                      chosenText,
                      'option',
                      (value, kind) => getLocalSpeechClipPath(value, kind)
                    );
                    if (chosenPaths && chosenPaths.length > 0) paths.push(...chosenPaths);
                  }
                }
              }
              const praisePath = getLocalSpeechClipPath(praise, 'sentence');
              if (praisePath) paths.push(praisePath);
              if (paths.length > 0) {
                void playLocalSpeechSequence(paths, true);
              } else {
                say(praise, 0.92);
              }
            }
            break;
          }
          case 'open': {
            playAdventureSfx('gateOpen');
            const glade = typeof event.gateIndex === 'number' ? layout.glades[event.gateIndex] : undefined;
            spawnParticles('open', glade ? glade.barrierX : fallbackX, layout.groundTop + 2.0);
            break;
          }
          case 'mergeStep':
            playAdventureSfx('mergeStep');
            break;
          case 'mergeHint':
            playUiChime('gentle');
            break;
          case 'acorn':
            playAdventureSfx('acorn');
            spawnParticles('acorn', event.x ?? fallbackX, event.y ?? fallbackY + 0.6);
            break;
          case 'fall':
            playUiChime('gentle');
            say('Попробуй ещё раз.', 0.95);
            break;
          case 'finish':
            playAdventureSfx('finish');
            spawnParticles('finish', layout.finishX, layout.groundTop + 2.2);
            break;
          default:
            break;
        }
      }
    },
    [layout, say, spawnParticles, speakGatePrompt]
  );

  const markFinished = useCallback(
    (finishedSim: AdventureSimState) => {
      if (finishedHandledRef.current) return;
      finishedHandledRef.current = true;
      const echoOutcomes: Array<{ echoKey: string; correctFirstTry: boolean }> = [];
      const mistakes: Array<{ sourceLevelNumber: number; sourceGateId: string }> = [];
      layout.spec.gates.forEach((gate, index) => {
        if (gate.kind === 'merge') return;
        const gateState = finishedSim.gates[index];
        if (!gateState) return;
        if (gate.reviewEchoKey) {
          echoOutcomes.push({
            echoKey: gate.reviewEchoKey,
            correctFirstTry: !wrongGateIndicesRef.current.has(index),
          });
          return;
        }
        if (wrongGateIndicesRef.current.has(index)) {
          mistakes.push({
            sourceLevelNumber: gate.reviewSourceLevelNumber ?? levelNumber,
            sourceGateId: gate.reviewSourceGateId ?? gate.id,
          });
        }
      });
      const result = {
        stars: computeAdventureStars({
          acorns: finishedSim.acornsCollected,
          totalAcorns: layout.totalAcorns,
          mistakes: finishedSim.mistakes,
        }),
        acorns: finishedSim.acornsCollected,
        mistakes: finishedSim.mistakes,
        review: { echoOutcomes, mistakes },
      };
      callbacksRef.current.onCompleteLevel(levelNumber, result);
    },
    [layout.totalAcorns, levelNumber]
  );

  // ── пауза ──
  const setPauseState = useCallback(
    (nextPaused: boolean) => {
      pausedRef.current = nextPaused;
      setPaused(nextPaused);
      keysRef.current = { left: false, right: false, jumpHeld: false };
      jumpPressedRef.current = false;
      if (nextPaused) {
        stopActiveSpeech();
      } else {
        const current = simRef.current;
        if (!current) return;
        const active = getActiveGate(layout, current);
        if (active && active.state.status === 'locked' && active.state.armed) {
          speakGatePrompt(current.activeGateIndex);
        }
      }
    },
    [layout, speakGatePrompt]
  );

  // ── главный цикл: фиксированный шаг симуляции + отрисовка ──
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let camX = layout.startX;
    let prevVersion = -1;
    owlRef.current = createOwlFlightState(layout);

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const current = simRef.current;
      if (!current) return;
      const dtReal = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;

      if (!pausedRef.current && !introOpenRef.current && !current.finished) {
        acc += dtReal;
        let steps = 0;
        while (acc >= ADVENTURE_STEP && steps < 6) {
          const input: AdventureInput = {
            left: keysRef.current.left,
            right: keysRef.current.right,
            jumpHeld: keysRef.current.jumpHeld,
            jumpPressed: jumpPressedRef.current,
          };
          jumpPressedRef.current = false;
          stepAdventureSim(current, layout, input);
          acc -= ADVENTURE_STEP;
          steps += 1;
          const events = drainAdventureEvents(current);
          if (events.length) handleEvents(events);
          if (current.finished) {
            acc = 0;
            markFinished(current);
            break;
          }
        }
        if (steps >= 6) acc = 0;
      } else {
        jumpPressedRef.current = false;
        acc = 0;
        const events = drainAdventureEvents(current);
        if (events.length) handleEvents(events);
        if (current.finished) markFinished(current);
      }

      if (current.uiVersion !== prevVersion) {
        prevVersion = current.uiVersion;
        setUi(snapshotUi(current));
      }

      // размеры canvas под контейнер
      const cssW = Math.max(1, stage.clientWidth);
      const cssH = Math.max(1, stage.clientHeight);
      const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
      const pxW = Math.round(cssW * dpr);
      const pxH = Math.round(cssH * dpr);
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }

      const metrics = getAdventureViewMetrics(cssW, cssH);
      let focusX =
        current.player.x +
        Math.max(-0.9, Math.min(0.9, current.player.vx * 0.16)) +
        current.player.facing * 0.5;
      // В мировых воротах камера мягко охватывает и героя, и все ответы,
      // чтобы крупные фонарики/домики не уезжали за край экрана.
      const activeIdx = current.activeGateIndex;
      if (activeIdx >= 0) {
        const activeGate = spec.gates[activeIdx];
        const positions = layout.glades[activeIdx]?.worldPickPositions;
        if (
          positions &&
          activeGate &&
          (activeGate.kind === 'bubble' || activeGate.kind === 'dweller')
        ) {
          const round = getAdventureGateRound(
            activeGate,
            current.gates[activeIdx]?.roundIndex ?? 0
          );
          const xs = round.options
            .map((option) => positions[option.id]?.x)
            .filter((value): value is number => typeof value === 'number');
          if (xs.length > 0) {
            const pad = activeGate.kind === 'dweller' ? 1.9 : 1.15;
            const minX = Math.min(current.player.x - 0.45, ...xs.map((x) => x - pad));
            const maxX = Math.max(current.player.x + 0.45, ...xs.map((x) => x + pad));
            focusX = (minX + maxX) / 2;
          }
        }
      }
      const targetCam = clampAdventureCameraX(layout, focusX, metrics.viewW);
      if (!pausedRef.current) {
        camX += (targetCam - camX) * (1 - Math.exp(-dtReal * 6));
      }
      viewRef.current.camX = camX;
      viewRef.current.time += dtReal;
      // Автономный полёт совёнка Умки (разведывает тропу, подлетает к воротам и смотрит на Тишу).
      const owl = owlRef.current ?? createOwlFlightState(layout);
      owlRef.current = owl;
      if (!pausedRef.current) {
        const owlTarget = computeOwlTarget(
          layout,
          current,
          viewRef.current.time,
          speakingRef.current,
          quietRef.current
        );
        stepOwlFlight(owl, owlTarget, dtReal, quietRef.current);
      }

      // Лёгкие data-атрибуты для автотестов и отладки (без влияния на игру).
      const xKey = current.player.x.toFixed(2);
      if (stage.dataset.advX !== xKey) stage.dataset.advX = xKey;
      const owlXKey = owl.x.toFixed(2);
      if (stage.dataset.advOwlX !== owlXKey) stage.dataset.advOwlX = owlXKey;
      if (stage.dataset.advOwlMode !== owl.mode) stage.dataset.advOwlMode = owl.mode;
      const speakKey = speakingRef.current ? '1' : '0';
      if (stage.dataset.advSpeaking !== speakKey) stage.dataset.advSpeaking = speakKey;
      const stateKey = current.finished ? 'finished' : pausedRef.current ? 'paused' : 'play';
      if (stage.dataset.advState !== stateKey) stage.dataset.advState = stateKey;
      // Обновляем лёгкие игровые частицы (отключаются в «спокойных анимациях»).
      const particles = particlesRef.current;
      if (quietRef.current) {
        if (particles.length > 0) particles.length = 0;
      } else if (!pausedRef.current && particles.length > 0) {
        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.life -= dtReal;
          if (pt.life <= 0) {
            particles.splice(i, 1);
            continue;
          }
          pt.x += pt.vx * dtReal;
          pt.y += pt.vy * dtReal;
          pt.vy -= 9.5 * dtReal;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderAdventureScene(ctx, layout, current, camX, viewRef.current.time, {
        width: cssW,
        height: cssH,
        quiet: quietRef.current,
        particles,
        owl: {
          x: owl.x,
          y: owl.y,
          facing: owl.facing,
          vx: owl.vx,
          tilt: owl.tilt,
          mode: owl.mode,
          speaking: speakingRef.current,
        },
      });
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [layout, handleEvents, markFinished]);

  // ── статус речи Умки для анимации на canvas и карточках ──
  useEffect(() => {
    const unsub = subscribeSpeechStatus((text) => {
      const active = Boolean(text);
      speakingRef.current = active;
      setIsSpeaking(active);
    });
    return () => {
      unsub();
      speakingRef.current = false;
      stopActiveSpeech();
    };
  }, []);

  // ── сенсорный режим ──
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    try {
      if (window.matchMedia('(pointer: coarse)').matches) setTouchMode(true);
    } catch {
      // ignore
    }
    const onTouch = () => setTouchMode(true);
    window.addEventListener('touchstart', onTouch, { passive: true, once: true });
    return () => window.removeEventListener('touchstart', onTouch);
  }, []);

  // ── сброс подсветки при смене ворот ──
  useEffect(() => {
    setHighlight(0);
  }, [ui.activeGateIndex, activeRoundIndex]);

  // ── клавиатура ──
  useEffect(() => {
    const answerHighlighted = () => {
      const current = simRef.current;
      if (!current) return;
      const active = getActiveGate(layout, current);
      if (!active || active.gate.kind !== 'choice' || active.state.status !== 'locked') return;
      const options = getAdventureGateRound(active.gate, active.state.roundIndex).options;
      const index = Math.min(options.length - 1, Math.max(0, highlightRef.current));
      answerAdventureGate(current, layout, current.activeGateIndex, options[index].id);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const current = simRef.current;
      if (!current) return;
      if (introOpenRef.current) {
        if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space' || code === 'Escape') {
          e.preventDefault();
          if (code !== 'Escape' || !e.repeat) closeLetterIntro();
        }
        return;
      }
      if (pausedRef.current) {
        if (code === 'Escape' || code === 'KeyP') {
          e.preventDefault();
          setPauseState(false);
        }
        return;
      }
      const active = getActiveGate(layout, current);
      const choiceOpen =
        Boolean(active) &&
        active!.gate.kind === 'choice' &&
        active!.state.status === 'locked' &&
        active!.state.armed &&
        !current.finished;

      if (choiceOpen && active && active.gate.kind === 'choice') {
        const count = getAdventureGateRound(active.gate, active.state.roundIndex).options.length;
        if (code === 'ArrowLeft' || code === 'KeyA') {
          e.preventDefault();
          setHighlight((h) => (h - 1 + count) % count);
        } else if (code === 'ArrowRight' || code === 'KeyD') {
          e.preventDefault();
          setHighlight((h) => (h + 1) % count);
        } else if (
          code === 'Space' ||
          code === 'Enter' ||
          code === 'NumpadEnter' ||
          code === 'ArrowUp' ||
          code === 'KeyW'
        ) {
          e.preventDefault();
          if (!e.repeat) answerHighlighted();
        } else if (code === 'Escape' || code === 'KeyP') {
          e.preventDefault();
          setPauseState(true);
        }
        return;
      }

      switch (code) {
        case 'ArrowLeft':
        case 'KeyA':
          e.preventDefault();
          if (!current.finished) keysRef.current.left = true;
          break;
        case 'ArrowRight':
        case 'KeyD':
          e.preventDefault();
          if (!current.finished) keysRef.current.right = true;
          break;
        case 'Space':
        case 'ArrowUp':
        case 'KeyW':
          e.preventDefault();
          if (!current.finished) {
            keysRef.current.jumpHeld = true;
            if (!e.repeat) jumpPressedRef.current = true;
          }
          break;
        case 'Escape':
        case 'KeyP':
          e.preventDefault();
          if (!current.finished) setPauseState(true);
          break;
        case 'Enter':
        case 'NumpadEnter':
          if (current.finished) {
            e.preventDefault();
            stopActiveSpeech();
            const nextLesson = callbacksRef.current.nextPrimerLessonNumber;
            if (typeof nextLesson === 'number' && callbacksRef.current.onOpenPrimerLesson) {
              callbacksRef.current.onOpenPrimerLesson(nextLesson);
            } else if (nextLesson === null && callbacksRef.current.onOpenPrimerLesson) {
              callbacksRef.current.onExitToMap();
            } else if (callbacksRef.current.hasNextLevel) {
              callbacksRef.current.onPlayLevel(levelNumber + 1);
            } else {
              callbacksRef.current.onExitTrail();
            }
          }
          break;
        default:
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          keysRef.current.left = false;
          break;
        case 'ArrowRight':
        case 'KeyD':
          keysRef.current.right = false;
          break;
        case 'Space':
        case 'ArrowUp':
        case 'KeyW':
          keysRef.current.jumpHeld = false;
          break;
        default:
          break;
      }
    };

    const onBlur = () => {
      keysRef.current = { left: false, right: false, jumpHeld: false };
      const current = simRef.current;
      if (current && !current.finished) setPauseState(true);
    };
    const onVisibility = () => {
      if (document.hidden) onBlur();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [layout, levelNumber, setPauseState, closeLetterIntro]);

  // ── тап по буквам моста-слияния на canvas ──
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const current = simRef.current;
    const canvas = canvasRef.current;
    if (!current || !canvas || pausedRef.current || current.finished) return;
    // Реагируем только на тапы по самой сцене, не по кнопкам и панели задания.
    if (e.target !== canvas) return;
    const active = getActiveGate(layout, current);
    if (
      !active ||
      active.state.status !== 'locked' ||
      !active.state.armed
    ) {
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const metrics = getAdventureViewMetrics(rect.width, rect.height);
    const world = screenToAdventureWorld(
      metrics,
      viewRef.current.camX,
      e.clientX - rect.left,
      e.clientY - rect.top
    );

    if (active.gate.kind === 'merge') {
      const parts = active.glade.mergePartX;
      if (!parts) return;
      if (world.y < ADVENTURE_SIM.groundTop + 0.7 || world.y > ADVENTURE_SIM.groundTop + 3.6) return;
      for (const idx of [0, 1] as const) {
        if (Math.abs(world.x - parts[idx]) <= 0.95) {
          tapAdventureMergePart(current, layout, current.activeGateIndex, idx);
          break;
        }
      }
      return;
    }

    if (active.gate.kind === 'bubble' || active.gate.kind === 'dweller') {
      const positions = active.glade.worldPickPositions;
      if (!positions) return;
      const isBubble = active.gate.kind === 'bubble';
      if (isBubble) {
        if (world.y < ADVENTURE_SIM.groundTop + 1.0 || world.y > ADVENTURE_SIM.groundTop + 4.2) return;
      } else if (world.y < ADVENTURE_SIM.groundTop - 0.2 || world.y > ADVENTURE_SIM.groundTop + 3.8) {
        return;
      }
      let picked: string | null = null;
      let pickedDist = Infinity;
      const activeRoundOptions = getAdventureGateRound(active.gate, active.state.roundIndex).options;
      for (const option of activeRoundOptions) {
        const pos = positions[option.id];
        if (!pos) continue;
        const dx = Math.abs(world.x - pos.x);
        const dy = Math.abs(world.y - pos.y);
        const radius = isBubble ? 1.1 : 1.55;
        if (dx <= radius && (isBubble ? dy <= radius : dy <= 3.5)) {
          const dist = dx + dy * 0.2;
          if (dist < pickedDist) {
            pickedDist = dist;
            picked = option.id;
          }
        }
      }
      if (picked) {
        tapAdventureWorldOption(current, layout, current.activeGateIndex, picked);
      }
    }
  };

  const handleReplayLevel = () => {
    stopActiveSpeech();
    callbacksRef.current.onPlayLevel(levelNumber);
  };

  return (
    <div
      ref={rootRef}
      className="w-full h-[100dvh] min-h-[100dvh] flex flex-col overflow-hidden bg-[#CFEFFF]"
      data-testid="adventure-runner"
    >
      <div
        ref={stageRef}
        className="adv-stage adv-stage-full relative flex-1 min-h-0 w-full overflow-hidden select-none"
        onPointerDown={handleStagePointerDown}
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full touch-none"
          aria-label={`Поляна ${levelNumber}: ${spec.title}`}
        />

        {/* Верхняя панель внутри сцены: назад, пауза, прогресс и компактные действия */}
        <div className="adv-hud pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:p-3">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              aria-label="К тропе"
              title="К тропе"
              data-testid="adventure-exit-btn"
              onClick={() => {
                stopActiveSpeech();
                callbacksRef.current.onExitTrail();
              }}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#e3c995] bg-white/90 text-slate-700 shadow-sm hover:bg-white cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Пауза"
              data-testid="adventure-pause-btn"
              onClick={() => setPauseState(true)}
              disabled={ui.finished}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#e3c995] bg-white/90 text-slate-700 shadow-sm hover:bg-white disabled:opacity-50 cursor-pointer"
            >
              <Pause className="h-5 w-5" />
            </button>
          </div>
          <div
            className="pointer-events-none mt-0.5 flex items-center gap-1 rounded-2xl border border-[#e3c995] bg-white/85 px-2 py-1.5 shadow-sm"
            data-testid="adventure-gate-progress"
            aria-label="Пройдено ворот знаний"
          >
            {spec.gates.map((gate, index) => {
              const gateState = ui.gateStates[index];
              const solved = gateState?.status === 'solved';
              const active = index === ui.activeGateIndex;
              return (
                <span
                  key={gate.id}
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black ${
                    solved
                      ? 'bg-emerald-500 text-white'
                      : active
                        ? 'bg-amber-400 text-amber-950 ring-2 ring-amber-200'
                        : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {solved ? '✓' : index + 1}
                </span>
              );
            })}
          </div>
          <div className="pointer-events-auto flex items-center gap-1.5">
            {typeof document !== 'undefined' &&
              typeof document.documentElement.requestFullscreen === 'function' && (
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  data-testid="adventure-fullscreen-btn"
                  aria-label={isFullscreen ? 'Выйти из полноэкранного режима' : 'Во весь экран'}
                  aria-pressed={isFullscreen}
                  title={isFullscreen ? 'Выйти из полноэкранного режима' : 'Во весь экран'}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#e3c995] bg-white/90 text-slate-700 shadow-sm hover:bg-white cursor-pointer"
                >
                  {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
                </button>
              )}
            <button
              type="button"
              onClick={openLetterIntro}
              data-testid="adventure-letter-intro-open"
              aria-label={letterIntro.kind === 'letter' ? 'О букве' : 'О поляне'}
              title={letterIntro.kind === 'letter' ? 'О букве' : 'О поляне'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#e3c995] bg-white/90 text-amber-900 shadow-sm hover:bg-white cursor-pointer"
            >
              <BookOpen className="h-5 w-5" />
            </button>
            <div className="inline-flex h-10 items-center gap-1 rounded-2xl border-2 border-[#e3c995] bg-white/90 px-2.5 text-xs font-extrabold text-slate-800 shadow-sm whitespace-nowrap">
              <span aria-hidden>🌰</span>
              <span data-testid="adventure-acorns">
                {ui.acorns}/{layout.totalAcorns}
              </span>
            </div>
          </div>
        </div>

        {/* Подсказка к мосту-слиянию */}
        {activeMergeGate && !paused && !ui.finished && (
          <div className="adv-prompt-compact pointer-events-none absolute inset-x-0 top-12 sm:top-14 flex flex-col items-center gap-1 px-2">
            <div className="pointer-events-auto inline-flex max-w-xl items-center gap-2.5 rounded-2xl border-2 border-[#D4B47A] bg-[#FFFDF6]/95 px-3 py-1.5 shadow-md">
              <UmkaAvatar
                size="sm"
                speaking={isSpeaking}
                title="Послушать Умку ещё раз"
                onClick={() => sayAdventure(activeMergeGate.prompt, 'prompt')}
              />
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 leading-none mb-0.5">
                  {isSpeaking ? 'Умка говорит…' : 'Умка спрашивает:'}
                </div>
                <p
                  className="font-display text-xs sm:text-sm font-black leading-snug text-slate-900"
                  data-testid="adventure-gate-prompt"
                >
                  {activeMergeGate.prompt}
                </p>
              </div>
              <button
                type="button"
                aria-label="Повторить задание"
                onClick={() => sayAdventure(activeMergeGate.prompt, 'prompt')}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            <span className="adv-prompt-hint rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] sm:text-xs font-extrabold text-slate-700">
              Наступи на буквы по порядку или нажми на них
            </span>
          </div>
        )}

        {/* Задание-загадка прямо в мире: Умка спрашивает, ответы — фонарики или домики */}
        {activeWorldGate && activeInfo && !paused && !ui.finished && (
          <div className="adv-prompt-compact pointer-events-none absolute inset-x-0 top-12 sm:top-14 flex flex-col items-center gap-1 px-2">
            <div className="pointer-events-auto inline-flex max-w-xl items-center gap-2.5 rounded-2xl border-2 border-[#D4B47A] bg-[#FFFDF6]/95 px-3 py-1.5 shadow-md">
              <UmkaAvatar
                size="sm"
                speaking={isSpeaking}
                title="Послушать Умку ещё раз"
                onClick={() => speakGatePrompt(activeInfo.index)}
              />
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 leading-none mb-0.5">
                  {isSpeaking ? 'Умка говорит…' : 'Умка спрашивает:'}
                </div>
                <p
                  className="font-display text-xs sm:text-sm font-black leading-snug text-slate-900"
                  data-testid="adventure-gate-prompt"
                >
                  {activeRound?.prompt ?? activeWorldGate.prompt}
                </p>
              </div>
              <button
                type="button"
                aria-label="Повторить задание"
                onClick={() => speakGatePrompt(activeInfo.index)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            {activeRound && activeRound.roundCount > 1 && (
              <span
                className="rounded-full border border-amber-300 bg-amber-100/95 px-2.5 py-0.5 text-[11px] sm:text-xs font-extrabold text-amber-900"
                data-testid="adventure-round-progress"
              >
                Серия: раунд {activeRound.roundIndex + 1} из {activeRound.roundCount}
              </span>
            )}
            <span className="adv-prompt-hint rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] sm:text-xs font-extrabold text-slate-700">
              {worldPromptHint}
            </span>
          </div>
        )}

        {/* Сенсорные кнопки движения (скрыты, когда открыты карточки) */}
        {touchMode && !ui.finished && !paused && !choiceActive && (
          <div className="adv-touch-controls pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-3 sm:p-4">
            <div className="flex gap-2.5">
              <button
                type="button"
                aria-label="Идти влево"
                data-testid="adventure-touch-left"
                className="adv-touch-btn pointer-events-auto"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  keysRef.current.left = true;
                }}
                onPointerUp={() => {
                  keysRef.current.left = false;
                }}
                onPointerCancel={() => {
                  keysRef.current.left = false;
                }}
                onLostPointerCapture={() => {
                  keysRef.current.left = false;
                }}
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Идти вправо"
                data-testid="adventure-touch-right"
                className="adv-touch-btn pointer-events-auto"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  keysRef.current.right = true;
                }}
                onPointerUp={() => {
                  keysRef.current.right = false;
                }}
                onPointerCancel={() => {
                  keysRef.current.right = false;
                }}
                onLostPointerCapture={() => {
                  keysRef.current.right = false;
                }}
              >
                <ArrowRight className="h-6 w-6" />
              </button>
            </div>
            <button
              type="button"
              aria-label="Прыжок"
              data-testid="adventure-touch-jump"
              className="adv-touch-btn adv-touch-jump pointer-events-auto"
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                keysRef.current.jumpHeld = true;
                jumpPressedRef.current = true;
              }}
              onPointerUp={() => {
                keysRef.current.jumpHeld = false;
              }}
              onPointerCancel={() => {
                keysRef.current.jumpHeld = false;
              }}
              onLostPointerCapture={() => {
                keysRef.current.jumpHeld = false;
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-8 w-8 fill-current">
                <path d="M12 3l7.5 8.4h-4.3V21H8.8v-9.6H4.5z" />
              </svg>
            </button>
          </div>
        )}

        {/* Карточки выбора ответа в воротах знаний */}
        {activeChoiceGate && activeInfo && !paused && !ui.finished && (
          <div className="adv-choice-wrap pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-2 sm:p-3">
            <div className="adv-choice-card pointer-events-auto w-full max-w-3xl rounded-3xl border-2 border-[#D4B47A] bg-[#FFFDF6]/97 p-3 shadow-[0_-8px_30px_rgba(60,40,10,0.18)] sm:p-4">
              <div className="adv-choice-head flex items-center gap-2.5">
                <UmkaAvatar
                  size="sm"
                  speaking={isSpeaking}
                  title="Послушать Умку ещё раз"
                  onClick={() => activeInfo && speakGatePrompt(activeInfo.index)}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-amber-700 leading-none mb-0.5">
                    <span>{isSpeaking ? 'Умка говорит…' : 'Умка спрашивает:'}</span>
                    {activeInfo.gate.kind !== 'merge' && activeInfo.gate.reviewEchoKey && (
                      <span
                        className="rounded-full border border-violet-300 bg-violet-100 px-2 py-0.5 text-[9px] sm:text-[10px] tracking-normal text-violet-900"
                        data-testid="adventure-echo-badge"
                      >
                        Лесное эхо
                      </span>
                    )}
                    {activeInfo.gate.kind !== 'merge' &&
                      !activeInfo.gate.reviewEchoKey &&
                      typeof activeInfo.gate.reviewSourceLevelNumber === 'number' && (
                        <span
                          className="rounded-full border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[9px] sm:text-[10px] tracking-normal text-emerald-900"
                          data-testid="adventure-recall-badge"
                        >
                          Вспомни из леса
                        </span>
                      )}
                    {activeRound && activeRound.roundCount > 1 && (
                      <span
                        className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[9px] sm:text-[10px] tracking-normal text-amber-900"
                        data-testid="adventure-round-progress"
                      >
                        Раунд {activeRound.roundIndex + 1} из {activeRound.roundCount}
                      </span>
                    )}
                  </div>
                  <p
                    className="font-display text-sm font-black leading-snug text-slate-900 sm:text-lg"
                    data-testid="adventure-gate-prompt"
                  >
                    {activeRound?.prompt ?? activeChoiceGate.prompt}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Повторить задание"
                  onClick={() => activeInfo && speakGatePrompt(activeInfo.index)}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
              <div
                className={`adv-choice-options mt-2.5 grid gap-2 ${
                  (activeRound?.options ?? activeChoiceGate.options).length === 4
                    ? 'grid-cols-2 sm:grid-cols-4'
                    : 'grid-cols-3'
                }`}
                role="group"
                aria-label="Варианты ответа"
              >
                {(activeRound?.options ?? activeChoiceGate.options).map((option, idx) => {
                  const shaking = activeInfo.state.shakeActive && activeInfo.state.shakeId === option.id;
                  const highlighted = highlight === idx;
                  const isPicture =
                    (activeRound?.optionStyle ?? activeChoiceGate.optionStyle) === 'picture';
                  return (
                    <div
                      key={`${option.id}-${shaking ? 'shake-' + activeInfo.state.wrongTries : 'idle'}`}
                      className="relative flex"
                    >
                      <button
                        type="button"
                        data-testid={`adventure-option-${option.id}`}
                        onClick={() => {
                          const current = simRef.current;
                          if (current) answerAdventureGate(current, layout, current.activeGateIndex, option.id);
                        }}
                        className={`adv-option ${isPicture ? 'adv-option-picture' : 'adv-option-text'} ${
                          highlighted ? 'adv-option-hi' : ''
                        } ${shaking ? 'adv-shake' : ''}`}
                      >
                        {isPicture ? (
                          <>
                            {option.iconKey ? (
                              <StoryIllustration
                                illustrationKey={option.iconKey}
                                alt=""
                                fallbackEmoji={option.emoji}
                                className="h-12 w-16 rounded-xl border border-amber-200/80 shadow-xs sm:h-16 sm:w-20"
                              />
                            ) : (
                              <span className="text-4xl leading-none sm:text-5xl" aria-hidden>
                                {option.emoji}
                              </span>
                            )}
                            <span className="mt-1 text-xs font-extrabold text-slate-700 sm:text-sm">
                              {option.label}
                            </span>
                          </>
                        ) : (
                          <span className="font-display text-2xl font-black tracking-wide text-slate-900 sm:text-3xl">
                            {option.label}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        data-testid={`adventure-listen-${option.id}`}
                        aria-label={`Послушать «${option.label}»`}
                        onClick={(e) => {
                          e.stopPropagation();
                          sayAdventure(option.audioText, 'option');
                        }}
                        className="adv-listen-btn absolute right-1.5 top-1.5 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full border border-sky-200 bg-white/95 text-sky-700 shadow-xs hover:bg-sky-50 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
              <p className="mt-1.5 hidden text-center text-[11px] font-semibold text-slate-500 sm:block">
                {touchMode
                  ? 'Нажми на карточку с правильным ответом.'
                  : 'Выбирай стрелками ← → и подтверди Пробелом или Enter. Можно нажать на карточку мышкой.'}
              </p>
            </div>
          </div>
        )}

        {/* Пауза */}
        {paused && !ui.finished && (
          <div
            className="adv-pause-overlay absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-slate-900/55 p-3"
            data-testid="adventure-pause-overlay"
          >
            <div className="adv-pause-card my-auto w-full max-w-sm space-y-3 rounded-3xl border-2 border-[#D4B47A] bg-[#FFFDF6] p-4 text-center shadow-2xl sm:p-5">
              <h3 className="font-display text-xl font-black text-slate-900">Пауза</h3>
              <p className="text-xs font-semibold text-slate-600">{spec.title}</p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  data-testid="adventure-resume-btn"
                  onClick={() => setPauseState(false)}
                  className="btn-toy inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-4 py-2 font-display text-sm font-extrabold text-white hover:bg-sky-600 cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Продолжить
                </button>
                <button
                  type="button"
                  data-testid="adventure-restart-btn"
                  onClick={handleReplayLevel}
                  className="btn-toy inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6] px-4 py-2 text-sm font-extrabold text-slate-800 hover:border-sky-400 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  Начать поляну заново
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      stopActiveSpeech();
                      callbacksRef.current.onExitTrail();
                    }}
                    className="btn-toy inline-flex min-h-11 items-center justify-center rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6] px-3 py-2 text-xs font-extrabold text-slate-800 hover:border-sky-400 cursor-pointer"
                  >
                    К тропе
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopActiveSpeech();
                      callbacksRef.current.onExitToMap();
                    }}
                    className="btn-toy inline-flex min-h-11 items-center justify-center rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6] px-3 py-2 text-xs font-extrabold text-slate-800 hover:border-sky-400 cursor-pointer"
                  >
                    На карту
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Итоги поляны */}
        {ui.finished && (
          <div
            className="adv-finish-overlay absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-3"
            data-testid="adventure-finish-overlay"
          >
            <div className="adv-finish-card my-auto w-full max-w-md space-y-2.5 rounded-3xl border-2 border-[#D4B47A] bg-gradient-to-br from-[#FFF9EE] via-[#FFFDF6] to-[#F2FAEC] p-4 text-center shadow-2xl sm:p-5">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-3 py-0.5 text-[11px] font-extrabold text-emerald-900">
                Поляна {levelNumber} пройдена!
              </div>
              <h3 className="font-display text-xl font-black text-slate-900 sm:text-2xl">{spec.title}</h3>
              <div
                className="flex items-center justify-center gap-1.5"
                data-testid="adventure-stars"
                aria-label={`Звёзд: ${finishStars} из 3`}
              >
                {[0, 1, 2].map((index) => (
                  <Star
                    key={index}
                    className={`h-9 w-9 ${index < finishStars ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`}
                  />
                ))}
              </div>
              <p className="text-xs font-bold text-slate-600 sm:text-sm">
                Жёлуди: {ui.acorns} из {layout.totalAcorns} ·{' '}
                {ui.mistakes === 0 ? 'Без ошибок в воротах!' : `Ошибок в воротах: ${ui.mistakes}`}
              </p>
              {chapterFinal ? (
                <div
                  className="rounded-2xl border-2 border-amber-300 bg-amber-50/90 px-3 py-2.5 text-center shadow-xs"
                  data-testid="adventure-chapter-reward"
                >
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
                    Глава {chapter.id} завершена!
                  </div>
                  <div className="mt-0.5 font-display text-base font-black text-slate-900">
                    <span className="mr-1.5" aria-hidden>{chapter.storyRewardEmoji}</span>
                    {chapter.storyRewardTitle}
                  </div>
                  <p className="mt-0.5 text-xs font-semibold leading-snug text-slate-700">
                    {chapter.storyCompleteText}
                  </p>
                </div>
              ) : (
                <p className="text-[11px] font-bold text-amber-800">
                  {chapter.storyRewardEmoji} Впереди награда главы: {chapter.storyRewardTitle}
                </p>
              )}
              <div className="adv-finish-actions flex flex-col gap-2 pt-1">
                {typeof nextPrimerLessonNumber === 'number' && onOpenPrimerLesson ? (
                  <button
                    type="button"
                    data-testid="adventure-next-btn"
                    onClick={() => {
                      stopActiveSpeech();
                      callbacksRef.current.onOpenPrimerLesson?.(nextPrimerLessonNumber);
                    }}
                    className="btn-toy inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 py-2 font-display text-base font-black text-white hover:bg-sky-600 cursor-pointer"
                  >
                    <span className="flex flex-col items-start leading-tight">
                      <span className="inline-flex items-center gap-1.5">
                        Дальше
                        <ChevronRight className="h-5 w-5" />
                      </span>
                      <span className="text-[11px] font-extrabold text-sky-50/95">
                        Урок {nextPrimerLessonNumber} в Букваре
                      </span>
                    </span>
                  </button>
                ) : nextPrimerLessonNumber === null && onOpenPrimerLesson ? (
                  <>
                    <div
                      className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-3 py-2 text-center text-xs font-extrabold leading-snug text-emerald-900"
                      data-testid="adventure-final-banner"
                    >
                      {allAdventureDone
                        ? '🎉 Букварь и все 40 полян пройдены!'
                        : '📖 Букварь пройден! Осталось пройти поляны.'}
                    </div>
                    <button
                      type="button"
                      data-testid="adventure-final-home-btn"
                      onClick={() => {
                        stopActiveSpeech();
                        callbacksRef.current.onExitToMap();
                      }}
                      className="btn-toy inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 py-2 font-display text-base font-black text-white hover:bg-sky-600 cursor-pointer"
                    >
                      На карту
                    </button>
                  </>
                ) : hasNextLevel ? (
                  <button
                    type="button"
                    data-testid="adventure-next-btn"
                    onClick={() => {
                      stopActiveSpeech();
                      callbacksRef.current.onPlayLevel(levelNumber + 1);
                    }}
                    className="btn-toy inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 py-2 font-display text-sm font-extrabold text-white hover:bg-sky-600 cursor-pointer"
                  >
                    Следующая поляна
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ) : null}
                <button
                  type="button"
                  data-testid="adventure-replay-btn"
                  onClick={handleReplayLevel}
                  className="btn-toy inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6] px-4 py-2 text-sm font-extrabold text-slate-800 hover:border-sky-400 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  Ещё раз
                </button>
                <button
                  type="button"
                  data-testid="adventure-trail-btn"
                  onClick={() => {
                    stopActiveSpeech();
                    callbacksRef.current.onExitTrail();
                  }}
                  className="btn-toy inline-flex min-h-11 items-center justify-center rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6] px-4 py-2 text-sm font-extrabold text-slate-800 hover:border-sky-400 cursor-pointer"
                >
                  К тропе
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {introOpen && (
        <AdventureLetterIntro
          intro={letterIntro}
          mission={gladeMission}
          isSpeaking={isSpeaking}
          soundEnabled={soundEnabled}
          onStart={closeLetterIntro}
        />
      )}
    </div>
  );
};
