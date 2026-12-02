import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, Merge, CheckCircle2, ArrowRight, ArrowLeft, RotateCcw, ChevronDown, Sparkles } from 'lucide-react';
import { PHONEMES, SYLLABLES, SyllableUnit } from '../../engine/curriculum';
import { LearnerState, orderItemsBySrs } from '../../engine/mastery';
import { scrollPageToTop } from '../../utils/scroll';
import { playSoftChime, speakRussian } from '../../utils/speech';
import { TutorHint } from '../TutorHint';

interface Level2SyllablesProps {
  state: LearnerState;
  soundEnabled: boolean;
  onAttempt: (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    errorPattern?: 'syllable_pause' | 'r_articulation';
  }) => void;
  onFinishMicroLesson: () => void;
}

export const Level2Syllables: React.FC<Level2SyllablesProps> = ({
  state,
  soundEnabled,
  onAttempt,
  onFinishMicroLesson,
}) => {
  const orderedSyllables = useMemo(() => orderItemsBySrs(SYLLABLES, state), []);
  const [sylIdx, setSylIdx] = useState(0);
  const [merged, setMerged] = useState(false);
  const [dragProgress, setDragProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [activeSoundTile, setActiveSoundTile] = useState<'consonant' | 'vowel' | null>(null);
  const [quizState, setQuizState] = useState<'idle' | 'correct' | 'retry'>('idle');
  const [showAllSyllables, setShowAllSyllables] = useState(false);
  const [startTime, setStartTime] = useState(() => Date.now());
  const [showHint, setShowHint] = useState(false);
  const [hintCycle, setHintCycle] = useState(0);
  const [hintPoints, setHintPoints] = useState<{
    start: { x: number; y: number };
    end: { x: number; y: number };
  } | null>(null);
  const dragStartXRef = useRef(0);
  const dragMovedRef = useRef(false);
  const dragSpokenRef = useRef(false);
  const listenTimersRef = useRef<number[]>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const consonantRef = useRef<HTMLDivElement | null>(null);
  const vowelRef = useRef<HTMLButtonElement | null>(null);

  const current: SyllableUnit = orderedSyllables[sylIdx] ?? SYLLABLES[0];
  const consonantUnit = PHONEMES.find((p) => p.letter === current.consonant);
  const vowelUnit = PHONEMES.find((p) => p.letter === current.vowel);
  const consonantCue = consonantUnit?.soundCue ?? current.consonant.toLowerCase();
  const vowelCue = vowelUnit?.soundCue ?? current.vowel.toLowerCase();
  const mergePrompt = `Соедини «${current.consonant}» и «${current.vowel}»`;

  const clearListenTimers = () => {
    for (const timer of listenTimersRef.current) {
      window.clearTimeout(timer);
    }
    listenTimersRef.current = [];
  };

  const speakConsonantSound = () => {
    clearListenTimers();
    setActiveSoundTile('consonant');
    speakRussian(consonantCue, soundEnabled, 0.72, 'phoneme');
    const clearTimer = window.setTimeout(() => setActiveSoundTile(null), 850);
    listenTimersRef.current.push(clearTimer);
  };

  const speakVowelSound = () => {
    clearListenTimers();
    setActiveSoundTile('vowel');
    speakRussian(vowelCue, soundEnabled, 0.72, 'phoneme');
    const clearTimer = window.setTimeout(() => setActiveSoundTile(null), 850);
    listenTimersRef.current.push(clearTimer);
  };

  const speakSeparatedSounds = () => {
    clearListenTimers();
    setActiveSoundTile('consonant');
    speakRussian(consonantCue, soundEnabled, 0.72, 'phoneme');

    const vowelTimer = window.setTimeout(() => {
      setActiveSoundTile('vowel');
      speakRussian(vowelCue, soundEnabled, 0.72, 'phoneme');
    }, 950);

    const endTimer = window.setTimeout(() => {
      setActiveSoundTile(null);
    }, 1850);

    listenTimersRef.current.push(vowelTimer, endTimer);
  };

  useEffect(() => {
    return () => clearListenTimers();
  }, []);

  useEffect(() => {
    clearListenTimers();
    setActiveSoundTile(null);
    const timer = window.setTimeout(() => {
      speakSeparatedSounds();
    }, 300);
    return () => {
      window.clearTimeout(timer);
      clearListenTimers();
    };
  }, [current.id, consonantCue, vowelCue, soundEnabled]);

  const measureHint = () => {
    const stage = stageRef.current;
    const consonant = consonantRef.current;
    const vowel = vowelRef.current;
    if (!stage || !consonant || !vowel) return null;
    const stageRect = stage.getBoundingClientRect();
    const consonantRect = consonant.getBoundingClientRect();
    const vowelRect = vowel.getBoundingClientRect();
    return {
      start: {
        x: consonantRect.left + consonantRect.width / 2 - stageRect.left,
        y: consonantRect.top + consonantRect.height / 2 - stageRect.top,
      },
      end: {
        x: vowelRect.left + vowelRect.width / 2 - stageRect.left,
        y: vowelRect.top + vowelRect.height / 2 - stageRect.top,
      },
    };
  };

  const hideHint = () => {
    setShowHint(false);
    setHintCycle((cycle) => cycle + 1);
  };

  const showHintNow = () => {
    if (!state.settings.showHints || merged) return;
    const points = measureHint();
    if (!points) return;
    setHintPoints(points);
    setShowHint(true);
  };

  useEffect(() => {
    if (!state.settings.showHints || merged) {
      setShowHint(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const points = measureHint();
      if (!points) return;
      setHintPoints(points);
      setShowHint(true);
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [current.id, merged, state.settings.showHints, hintCycle]);

  const distractors = orderedSyllables.filter((s) => s.id !== current.id).slice(0, 2);
  const quizChoices = [current, ...distractors].sort((a, b) => a.syllable.localeCompare(b.syllable, 'ru'));

  const handleMerge = () => {
    hideHint();
    clearListenTimers();
    setActiveSoundTile(null);
    setMerged(true);
    setDragProgress(1);
    setIsDragging(false);
    playSoftChime('tap', soundEnabled);
    speakRussian(current.syllable.toLowerCase(), soundEnabled, 0.78, 'syllable');
  };

  const handleResetMerge = () => {
    hideHint();
    clearListenTimers();
    setActiveSoundTile(null);
    setMerged(false);
    setDragProgress(0);
    setIsDragging(false);
  };

  const handleConsonantPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    hideHint();
    if (merged) {
      speakConsonantSound();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartXRef.current = e.clientX;
    dragMovedRef.current = false;
    dragSpokenRef.current = false;
    setIsDragging(true);
  };

  const handleConsonantPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || merged) return;
    const rawDx = e.clientX - dragStartXRef.current;
    if (Math.abs(rawDx) > 6) {
      dragMovedRef.current = true;
    }
    const dx = Math.max(0, rawDx);
    const progress = Math.min(1, dx / 90);
    setDragProgress(progress);
    if (progress >= 0.14 && !dragSpokenRef.current) {
      dragSpokenRef.current = true;
      speakRussian(consonantCue, soundEnabled, 0.72, 'phoneme');
    }
    if (progress >= 0.72) {
      clearListenTimers();
      setActiveSoundTile(null);
      setMerged(true);
      setDragProgress(1);
      setIsDragging(false);
      playSoftChime('tap', soundEnabled);
      speakRussian(current.syllable.toLowerCase(), soundEnabled, 0.78, 'syllable');
    }
  };

  const handleConsonantPointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (!dragMovedRef.current) {
      speakConsonantSound();
    }
    if (!merged) {
      setDragProgress(0);
    }
  };

  const handleChooseSyllable = (chosen: SyllableUnit) => {
    const elapsed = Date.now() - startTime;

    if (chosen.id === current.id) {
      playSoftChime('success', soundEnabled);
      speakRussian(chosen.syllable.toLowerCase(), soundEnabled, 0.8, 'syllable');
      setQuizState('correct');
      onAttempt({
        itemId: current.id,
        label: current.syllable,
        level: 2,
        isCorrect: true,
        responseMs: elapsed,
      });
    } else {
      playSoftChime('gentle', soundEnabled);
      speakRussian('Послушай ещё раз!', soundEnabled, 0.9, 'sentence');
      setQuizState('retry');
      onAttempt({
        itemId: current.id,
        label: current.syllable,
        level: 2,
        isCorrect: false,
        responseMs: elapsed,
        errorPattern: current.consonant === 'Р' ? 'r_articulation' : 'syllable_pause',
      });
    }
  };

  const handleNext = () => {
    if (sylIdx < orderedSyllables.length - 1) {
      setSylIdx((i) => i + 1);
      setMerged(false);
      setDragProgress(0);
      setActiveSoundTile(null);
      setQuizState('idle');
      setStartTime(Date.now());
    } else {
      onFinishMicroLesson();
    }
    scrollPageToTop();
  };

  return (
    <div className="space-y-8" data-testid="level-2-stage">
      {/* Focused step bar + collapsible list */}
      <div className="space-y-3 border-b-2 border-sky-200/80 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSylIdx((i) => Math.max(0, i - 1));
                setMerged(false);
                setDragProgress(0);
                setActiveSoundTile(null);
                setQuizState('idle');
                setStartTime(Date.now());
              }}
              disabled={sylIdx === 0}
              aria-label="Предыдущий слог"
              className="btn-toy p-2.5 rounded-xl bg-white border border-b-2 border-slate-300 text-slate-700 hover:border-indigo-400 disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="font-mono-num text-sm font-extrabold text-slate-700 px-2">
              {sylIdx + 1} / {orderedSyllables.length}
            </span>
            <button
              type="button"
              onClick={() => {
                setSylIdx((i) => Math.min(orderedSyllables.length - 1, i + 1));
                setMerged(false);
                setDragProgress(0);
                setActiveSoundTile(null);
                setQuizState('idle');
                setStartTime(Date.now());
              }}
              disabled={sylIdx === orderedSyllables.length - 1}
              aria-label="Следующий слог"
              className="btn-toy p-2.5 rounded-xl bg-white border border-b-2 border-slate-300 text-slate-700 hover:border-indigo-400 disabled:opacity-40 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAllSyllables((v) => !v)}
            aria-expanded={showAllSyllables}
            className="btn-toy inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 border border-b-2 border-indigo-200 text-xs font-extrabold text-indigo-900 hover:bg-indigo-100 cursor-pointer"
          >
            Все слоги ({orderedSyllables.length})
            <ChevronDown className={`w-4 h-4 transition-transform ${showAllSyllables ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {showAllSyllables && (
          <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pt-1 pb-1" aria-label="Слоги">
            {orderedSyllables.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSylIdx(idx);
                  setMerged(false);
                  setDragProgress(0);
                  setActiveSoundTile(null);
                  setQuizState('idle');
                  setStartTime(Date.now());
                }}
                className={`btn-toy px-3.5 py-1.5 rounded-xl text-sm font-display font-extrabold border-2 border-b-4 cursor-pointer whitespace-nowrap shrink-0 ${
                  idx === sylIdx
                    ? 'bg-indigo-500 text-white border-indigo-700'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-indigo-300'
                }`}
              >
                {s.syllable}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Visual Syllable Merging Stage */}
      <div className="hc-surface bg-white/95 border-2 border-indigo-200 rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900">
            {mergePrompt}
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => speakRussian(mergePrompt, soundEnabled, 0.85, 'sentence')}
              aria-label={`Слушать задание: ${mergePrompt}`}
              className="btn-toy inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-sky-50 text-sky-900 border-2 border-b-4 border-sky-200 font-display font-extrabold hover:bg-sky-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-5 h-5 text-sky-600" />
              Слушать задание
            </button>
            {state.settings.showHints && !merged && (
              <button
                type="button"
                onClick={showHintNow}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-violet-200 bg-violet-50 text-violet-800 text-xs font-extrabold hover:bg-violet-100 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Подсказка
              </button>
            )}
          </div>
        </div>

        {/* Animated & Draggable Track */}
        <div
          ref={stageRef}
          data-testid="syllable-merge-track"
          data-merged={merged ? 'true' : 'false'}
          onPointerDown={hideHint}
          className="relative bg-gradient-to-b from-sky-50/80 to-emerald-50/70 border-2 border-sky-200 rounded-3xl py-10 px-6 flex flex-col items-center justify-center gap-3 overflow-hidden select-none"
        >
          {hintPoints && (
            <TutorHint
              show={showHint && !merged}
              mode="drag"
              label={`Потяни «${current.consonant}» к «${current.vowel}»`}
              start={hintPoints.start}
              end={hintPoints.end}
              quiet={state.settings.quietAnimations}
            />
          )}
          {/* Decorative track line + live drag progress glow */}
          {!showHint && (
            <div
              aria-hidden="true"
              className="absolute inset-x-10 bottom-6 h-2 rounded-full bg-amber-200/80 overflow-hidden"
            >
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-amber-400 to-rose-400 transition-all duration-150"
                style={{ width: `${Math.round((merged ? 1 : dragProgress) * 100)}%` }}
              />
            </div>
          )}

          <div className="relative flex items-center justify-center gap-8">
            <div
              ref={consonantRef}
              role="slider"
              aria-label={`Послушать или потянуть звук ${current.consonant}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round((merged ? 1 : dragProgress) * 100)}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  speakConsonantSound();
                } else if (e.key === 'ArrowRight' && !merged) {
                  e.preventDefault();
                  handleMerge();
                }
              }}
              onPointerDown={handleConsonantPointerDown}
              onPointerMove={handleConsonantPointerMove}
              onPointerUp={handleConsonantPointerUp}
              onPointerCancel={handleConsonantPointerUp}
              style={
                !merged
                  ? { transform: `translateX(${Math.round(dragProgress * 32)}px)` }
                  : undefined
              }
              className={`w-20 h-20 sm:w-28 sm:h-28 rounded-3xl bg-sky-500 border-2 border-b-4 border-sky-700 text-white flex items-center justify-center shadow-sm touch-none ${
                isDragging
                  ? 'scale-105 cursor-grabbing ring-4 ring-sky-300/60'
                  : merged
                    ? 'translate-x-8 rounded-r-none transition-transform duration-300 ease-out cursor-pointer'
                    : 'cursor-grab hover:scale-[1.03] transition-transform duration-200'
              } ${activeSoundTile === 'consonant' ? 'ring-4 ring-amber-300 scale-105' : ''}`}
            >
              <span className="font-display text-4xl font-black leading-none sm:text-5xl">{current.consonant}</span>
            </div>

            {!merged && (
              <span
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-3xl font-black text-amber-500 select-none transition-opacity"
                style={{ opacity: Math.max(0.25, 1 - dragProgress) }}
                aria-hidden="true"
              >
                →
              </span>
            )}

            <button
              ref={vowelRef}
              type="button"
              onClick={speakVowelSound}
              aria-label={`Послушать звук ${current.vowel}`}
              className={`w-20 h-20 sm:w-28 sm:h-28 rounded-3xl bg-rose-500 border-2 border-b-4 border-rose-700 text-white flex items-center justify-center shadow-sm cursor-pointer hover:brightness-105 ${
                merged
                  ? 'rounded-l-none transition-transform duration-300 ease-out'
                  : 'transition-transform duration-200'
              } ${activeSoundTile === 'vowel' ? 'ring-4 ring-amber-300 scale-105' : ''}`}
            >
              <span className="font-display text-4xl font-black leading-none sm:text-5xl">{current.vowel}</span>
            </button>
          </div>

          {!merged && !showHint && (
            <p className="text-xs font-bold text-sky-800/80">
              Нажми на букву, чтобы услышать звук, или потяни «{current.consonant}» к «{current.vowel}»
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4">
          {!merged ? (
            <button
              type="button"
              onClick={handleMerge}
              className="btn-toy inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl bg-indigo-500 text-white font-display text-lg font-extrabold border-b-4 border-indigo-700 hover:bg-indigo-600 cursor-pointer"
            >
              <Merge className="w-5 h-5" />
              Соедини
            </button>
          ) : (
            <div className="animate-card-pop flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => speakRussian(current.syllable.toLowerCase(), soundEnabled, 0.78, 'syllable')}
                aria-label={`Повторить слог ${current.syllable}`}
                className="btn-toy px-5 py-3 rounded-2xl bg-amber-100 border-2 border-b-4 border-amber-300 text-indigo-800 font-display text-4xl font-black hover:bg-amber-200 cursor-pointer"
              >
                {current.syllable}
              </button>
              <button
                type="button"
                onClick={handleResetMerge}
                aria-label="Разъединить звуки и попробовать снова"
                className="btn-toy inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border-2 border-b-4 border-slate-300 bg-white text-slate-700 font-bold hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Ещё раз
              </button>
            </div>
          )}
        </div>

        {/* Practice Recognition: Audio-first syllable catch without text spoiler */}
        <div className="border-t-2 border-slate-100 pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-xl font-black text-slate-900">
              Найди слог на слух
            </h3>
            <button
              type="button"
              onClick={() => speakRussian(current.syllable.toLowerCase(), soundEnabled, 0.78, 'syllable')}
              aria-label={`Послушать загаданный слог ${current.syllable}`}
              className="btn-toy inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-100 text-sky-900 border-b-2 border-sky-300 text-sm font-extrabold hover:bg-sky-200 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              Послушать слог
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4">
            {quizChoices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => handleChooseSyllable(choice)}
                aria-label={`Слог ${choice.syllable}`}
                className="btn-toy h-22 rounded-2xl border-2 border-b-4 border-indigo-200 bg-indigo-50/50 hover:border-indigo-400 hover:bg-indigo-100/70 font-display text-3xl font-black text-slate-900 cursor-pointer"
              >
                {choice.syllable}
              </button>
            ))}
          </div>

          {quizState === 'correct' && (
            <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-emerald-950 font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                Верно!
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="btn-toy inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
              >
                {sylIdx < orderedSyllables.length - 1 ? 'Дальше' : 'Готово'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {quizState === 'retry' && (
            <div className="animate-gentle-wobble rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 text-sm text-amber-950 font-medium">
              Ещё раз
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

