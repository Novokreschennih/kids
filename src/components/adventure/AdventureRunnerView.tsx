import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronRight, Pause, Play, RotateCcw, Star, Volume2 } from 'lucide-react';
import {
  ADVENTURE_LEVEL_COUNT,
  computeAdventureStars,
  type AdventureChoiceGate,
  type AdventureMergeGate,
} from '../../engine/adventure';
import {
  ADVENTURE_SIM,
  ADVENTURE_STEP,
  answerAdventureGate,
  createAdventureLevelLayout,
  createAdventureSim,
  drainAdventureEvents,
  getActiveGate,
  stepAdventureSim,
  tapAdventureMergePart,
  type AdventureInput,
  type AdventureSimEvent,
  type AdventureSimState,
} from '../../engine/adventureSim';
import {
  clampAdventureCameraX,
  getAdventureViewMetrics,
  renderAdventureScene,
  screenToAdventureWorld,
} from '../../adventure/renderAdventure';
import { playUiChime, speakRussian, stopActiveSpeech } from '../../utils/speech';

interface AdventureRunnerViewProps {
  levelNumber: number;
  soundEnabled: boolean;
  quietAnimations: boolean;
  hasNextLevel: boolean;
  onCompleteLevel: (
    levelNumber: number,
    result: { stars: number; acorns: number; mistakes: number }
  ) => void;
  /** Выйти к списку полян «Тропы Умки». */
  onExitTrail: () => void;
  /** Выйти на основную карту «Слогомира». */
  onExitToMap: () => void;
  /** Запустить поляну (повтор или следующую). */
  onPlayLevel: (levelNumber: number) => void;
}

interface RunnerUi {
  version: number;
  activeGateIndex: number;
  gateStates: Array<{
    status: 'locked' | 'solved';
    armed: boolean;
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
  onExitTrail,
  onExitToMap,
  onPlayLevel,
}) => {
  const layout = useMemo(() => createAdventureLevelLayout(levelNumber), [levelNumber]);
  const spec = layout.spec;
  const simRef = useRef<AdventureSimState | null>(null);
  if (!simRef.current) simRef.current = createAdventureSim(layout);
  const sim = simRef.current;

  const [ui, setUi] = useState<RunnerUi>(() => snapshotUi(sim));
  const [paused, setPaused] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [touchMode, setTouchMode] = useState(false);

  const pausedRef = useRef(false);
  const highlightRef = useRef(0);
  const keysRef = useRef({ left: false, right: false, jumpHeld: false });
  const jumpPressedRef = useRef(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef({ camX: layout.startX, time: 0 });
  const finishedHandledRef = useRef(false);

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const quietRef = useRef(quietAnimations);
  quietRef.current = quietAnimations;
  const callbacksRef = useRef({ onCompleteLevel, onExitTrail, onExitToMap, onPlayLevel, hasNextLevel });
  callbacksRef.current = { onCompleteLevel, onExitTrail, onExitToMap, onPlayLevel, hasNextLevel };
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
  const activeChoiceGate: AdventureChoiceGate | null =
    choiceActive && activeInfo && activeInfo.gate.kind === 'choice'
      ? (activeInfo.gate as AdventureChoiceGate)
      : null;
  const activeMergeGate: AdventureMergeGate | null =
    mergeActive && activeInfo && activeInfo.gate.kind === 'merge'
      ? (activeInfo.gate as AdventureMergeGate)
      : null;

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

  const speakGatePrompt = useCallback(
    (gateIndex: number) => {
      const gate = spec.gates[gateIndex];
      if (gate) say(gate.prompt, 0.9, 'sentence');
    },
    [spec, say]
  );

  const handleEvents = useCallback(
    (events: AdventureSimEvent[]) => {
      for (const event of events) {
        switch (event.type) {
          case 'gateArm':
            if (typeof event.gateIndex === 'number') speakGatePrompt(event.gateIndex);
            break;
          case 'wrong':
            playUiChime('gentle');
            say('Попробуй ещё раз.', 0.95);
            break;
          case 'correct':
            playUiChime('success');
            say('Молодец!', 0.95);
            break;
          case 'mergeStep':
            playUiChime('tap');
            break;
          case 'mergeHint':
            playUiChime('gentle');
            break;
          case 'acorn':
            playUiChime('tap');
            break;
          case 'fall':
            playUiChime('gentle');
            say('Попробуй ещё раз.', 0.95);
            break;
          case 'finish':
            playUiChime('celebrate');
            break;
          default:
            break;
        }
      }
    },
    [say, speakGatePrompt]
  );

  const markFinished = useCallback(
    (finishedSim: AdventureSimState) => {
      if (finishedHandledRef.current) return;
      finishedHandledRef.current = true;
      const result = {
        stars: computeAdventureStars({
          acorns: finishedSim.acornsCollected,
          totalAcorns: layout.totalAcorns,
          mistakes: finishedSim.mistakes,
        }),
        acorns: finishedSim.acornsCollected,
        mistakes: finishedSim.mistakes,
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

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const current = simRef.current;
      if (!current) return;
      const dtReal = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;

      if (!pausedRef.current && !current.finished) {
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
      const targetCam = clampAdventureCameraX(
        layout,
        current.player.x + Math.max(-0.9, Math.min(0.9, current.player.vx * 0.16)) + current.player.facing * 0.5,
        metrics.viewW
      );
      if (!pausedRef.current) {
        camX += (targetCam - camX) * (1 - Math.exp(-dtReal * 6));
      }
      viewRef.current.camX = camX;
      viewRef.current.time += dtReal;
      // Лёгкие data-атрибуты для автотестов и отладки (без влияния на игру).
      const xKey = current.player.x.toFixed(2);
      if (stage.dataset.advX !== xKey) stage.dataset.advX = xKey;
      const stateKey = current.finished ? 'finished' : pausedRef.current ? 'paused' : 'play';
      if (stage.dataset.advState !== stateKey) stage.dataset.advState = stateKey;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderAdventureScene(ctx, layout, current, camX, viewRef.current.time, {
        width: cssW,
        height: cssH,
        quiet: quietRef.current,
      });
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [layout, handleEvents, markFinished]);

  // ── очистка речи при уходе с поляны ──
  useEffect(() => {
    return () => {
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
  }, [ui.activeGateIndex]);

  // ── клавиатура ──
  useEffect(() => {
    const answerHighlighted = () => {
      const current = simRef.current;
      if (!current) return;
      const active = getActiveGate(layout, current);
      if (!active || active.gate.kind !== 'choice' || active.state.status !== 'locked') return;
      const options = active.gate.options;
      const index = Math.min(options.length - 1, Math.max(0, highlightRef.current));
      answerAdventureGate(current, layout, current.activeGateIndex, options[index].id);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const current = simRef.current;
      if (!current) return;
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
        const count = active.gate.options.length;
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
            if (callbacksRef.current.hasNextLevel) callbacksRef.current.onPlayLevel(levelNumber + 1);
            else callbacksRef.current.onExitTrail();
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
  }, [layout, levelNumber, setPauseState]);

  // ── тап по буквам моста-слияния на canvas ──
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const current = simRef.current;
    if (!current || pausedRef.current) return;
    const active = getActiveGate(layout, current);
    if (
      !active ||
      active.gate.kind !== 'merge' ||
      active.state.status !== 'locked' ||
      !active.state.armed ||
      current.finished
    ) {
      return;
    }
    const parts = active.glade.mergePartX;
    if (!parts) return;
    const target = e.target as HTMLElement;
    const rect = target.tagName === 'CANVAS' && canvasRef.current
      ? canvasRef.current.getBoundingClientRect()
      : canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const metrics = getAdventureViewMetrics(rect.width, rect.height);
    const world = screenToAdventureWorld(metrics, viewRef.current.camX, e.clientX - rect.left, e.clientY - rect.top);
    if (world.y < ADVENTURE_SIM.groundTop + 0.7 || world.y > ADVENTURE_SIM.groundTop + 3.6) return;
    for (const idx of [0, 1] as const) {
      if (Math.abs(world.x - parts[idx]) <= 0.95) {
        tapAdventureMergePart(current, layout, current.activeGateIndex, idx);
        break;
      }
    }
  };

  const handleReplayLevel = () => {
    stopActiveSpeech();
    callbacksRef.current.onPlayLevel(levelNumber);
  };

  return (
    <div className="max-w-5xl w-full mx-auto space-y-3" data-testid="adventure-runner">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopActiveSpeech();
            callbacksRef.current.onExitTrail();
          }}
          className="btn-toy inline-flex min-h-11 items-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6]/95 px-4 py-2 text-sm font-extrabold text-slate-800 hover:border-sky-400 cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          К тропе
        </button>
        <div className="text-center flex-1 min-w-0 order-first sm:order-none basis-full sm:basis-auto">
          <div className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-emerald-700">
            Поляна {levelNumber} из {ADVENTURE_LEVEL_COUNT}
          </div>
          <h2 className="font-display text-lg sm:text-2xl font-black text-slate-900 truncate">{spec.title}</h2>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-2xl border border-[#DFC99B] bg-[#FDFBF6]/95 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-slate-800 whitespace-nowrap">
          <span aria-hidden>🌰</span>
          <span data-testid="adventure-acorns">
            {ui.acorns}/{layout.totalAcorns}
          </span>
        </div>
      </div>

      <div
        ref={stageRef}
        className="adv-stage relative w-full overflow-hidden rounded-3xl border-2 border-[#D4B47A] shadow-[0_14px_38px_rgba(88,63,28,0.16)] select-none"
        onPointerDown={handleStagePointerDown}
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full touch-none"
          aria-label={`Поляна ${levelNumber}: ${spec.title}`}
        />

        {/* Верхняя панель внутри сцены: пауза и прогресс ворот */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2 sm:p-3">
          <button
            type="button"
            aria-label="Пауза"
            data-testid="adventure-pause-btn"
            onClick={() => setPauseState(true)}
            disabled={ui.finished}
            className="pointer-events-auto inline-flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#e3c995] bg-white/90 text-slate-700 shadow-sm hover:bg-white disabled:opacity-50 cursor-pointer"
          >
            <Pause className="h-5 w-5" />
          </button>
          <div
            className="pointer-events-none flex items-center gap-1.5 rounded-2xl border border-[#e3c995] bg-white/85 px-2.5 py-1.5 shadow-sm"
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
          <span className="h-10 w-10" aria-hidden />
        </div>

        {/* Подсказка к мосту-слиянию */}
        {activeMergeGate && !paused && !ui.finished && (
          <div className="pointer-events-none absolute inset-x-0 top-12 sm:top-14 flex flex-col items-center gap-1 px-2">
            <div className="pointer-events-auto inline-flex max-w-xl items-center gap-2 rounded-2xl border-2 border-[#D4B47A] bg-[#FFFDF6]/95 px-3 py-1.5 shadow-md">
              <span aria-hidden className="text-base leading-none">🦉</span>
              <p
                className="font-display text-xs sm:text-sm font-black leading-snug text-slate-900"
                data-testid="adventure-gate-prompt"
              >
                {activeMergeGate.prompt}
              </p>
              <button
                type="button"
                aria-label="Повторить задание"
                onClick={() => say(activeMergeGate.prompt, 0.9, 'sentence')}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] sm:text-xs font-extrabold text-slate-700">
              Наступи на буквы по порядку или нажми на них
            </span>
          </div>
        )}

        {/* Сенсорные кнопки движения (скрыты, когда открыты карточки) */}
        {touchMode && !ui.finished && !paused && !choiceActive && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-3 sm:p-4">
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
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-2 sm:p-3">
            <div className="pointer-events-auto w-full max-w-3xl rounded-3xl border-2 border-[#D4B47A] bg-[#FFFDF6]/97 p-3 shadow-[0_-8px_30px_rgba(60,40,10,0.18)] sm:p-4">
              <div className="flex items-start gap-2">
                <span aria-hidden className="text-xl leading-none sm:text-2xl">🦉</span>
                <p
                  className="flex-1 font-display text-sm font-black leading-snug text-slate-900 sm:text-lg"
                  data-testid="adventure-gate-prompt"
                >
                  {activeChoiceGate.prompt}
                </p>
                <button
                  type="button"
                  aria-label="Повторить задание"
                  onClick={() => say(activeChoiceGate.prompt, 0.9, 'sentence')}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
              <div
                className={`mt-2.5 grid gap-2 ${
                  activeChoiceGate.options.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
                }`}
                role="group"
                aria-label="Варианты ответа"
              >
                {activeChoiceGate.options.map((option, idx) => {
                  const shaking = activeInfo.state.shakeActive && activeInfo.state.shakeId === option.id;
                  const highlighted = highlight === idx;
                  return (
                    <button
                      key={`${option.id}-${shaking ? 'shake-' + activeInfo.state.wrongTries : 'idle'}`}
                      type="button"
                      data-testid={`adventure-option-${option.id}`}
                      onClick={() => {
                        const current = simRef.current;
                        if (current) answerAdventureGate(current, layout, current.activeGateIndex, option.id);
                      }}
                      className={`adv-option ${activeChoiceGate.optionStyle === 'picture' ? 'adv-option-picture' : 'adv-option-text'} ${
                        highlighted ? 'adv-option-hi' : ''
                      } ${shaking ? 'adv-shake' : ''}`}
                    >
                      {activeChoiceGate.optionStyle === 'picture' ? (
                        <>
                          <span className="text-4xl leading-none sm:text-5xl" aria-hidden>
                            {option.emoji}
                          </span>
                          <span className="mt-1 text-xs font-extrabold text-slate-700 sm:text-sm">{option.label}</span>
                        </>
                      ) : (
                        <span className="font-display text-2xl font-black tracking-wide text-slate-900 sm:text-3xl">
                          {option.label}
                        </span>
                      )}
                    </button>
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
            className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/55 p-3"
            data-testid="adventure-pause-overlay"
          >
            <div className="w-full max-w-sm space-y-3 rounded-3xl border-2 border-[#D4B47A] bg-[#FFFDF6] p-4 text-center shadow-2xl sm:p-5">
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
            className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/50 p-3"
            data-testid="adventure-finish-overlay"
          >
            <div className="w-full max-w-md space-y-2.5 rounded-3xl border-2 border-[#D4B47A] bg-gradient-to-br from-[#FFF9EE] via-[#FFFDF6] to-[#F2FAEC] p-4 text-center shadow-2xl sm:p-5">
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
              <div className="flex flex-col gap-2 pt-1">
                {hasNextLevel && (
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
                )}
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

      <p className="text-center text-xs font-semibold text-slate-500">
        {touchMode
          ? 'Кнопки внизу — идти и прыгать. В воротах знаний нажимай на карточку с ответом, а на мосту-слиянии — на буквы.'
          : '← → или A/D — идти, Пробел — прыжок. В воротах знаний выбирай ответ стрелками и подтверждай Пробелом или Enter.'}
      </p>
    </div>
  );
};
