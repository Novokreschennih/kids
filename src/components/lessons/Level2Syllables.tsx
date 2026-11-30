import React, { useEffect, useMemo, useState } from 'react';
import { Volume2, Merge, CheckCircle2, ArrowRight, RotateCcw } from 'lucide-react';
import { SYLLABLES, SyllableUnit } from '../../engine/curriculum';
import { LearnerState, orderItemsBySrs } from '../../engine/mastery';
import { playSoftChime, speakRussian } from '../../utils/speech';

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
  const [quizState, setQuizState] = useState<'idle' | 'correct' | 'retry'>('idle');
  const [startTime, setStartTime] = useState(() => Date.now());

  const current: SyllableUnit = orderedSyllables[sylIdx] ?? SYLLABLES[0];

  useEffect(() => {
    const timer = window.setTimeout(() => {
      speakRussian(current.mergeCue, soundEnabled, 0.72, 'syllable');
    }, 300);
    return () => window.clearTimeout(timer);
  }, [current.id, current.mergeCue, soundEnabled]);

  const distractors = orderedSyllables.filter((s) => s.id !== current.id).slice(0, 2);
  const quizChoices = [current, ...distractors].sort((a, b) => a.syllable.localeCompare(b.syllable, 'ru'));

  const handleMerge = () => {
    setMerged(true);
    speakRussian(current.mergeCue, soundEnabled, 0.72, 'syllable');
  };

  const handleResetMerge = () => {
    setMerged(false);
  };

  const handleChooseSyllable = (chosen: SyllableUnit) => {
    const elapsed = Date.now() - startTime;
    speakRussian(chosen.syllable.toLowerCase(), soundEnabled, 0.8, 'syllable');

    if (chosen.id === current.id) {
      playSoftChime('success', soundEnabled);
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
      setQuizState('idle');
      setStartTime(Date.now());
    } else {
      onFinishMicroLesson();
    }
  };

  return (
    <div className="space-y-8" data-testid="level-2-stage">
      <div className="flex flex-nowrap items-center gap-2 overflow-x-auto border-b-2 border-sky-200/80 pb-3" aria-label="Слоги">
        {orderedSyllables.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setSylIdx(idx);
              setMerged(false);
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

      {/* Visual Syllable Merging Stage */}
      <div className="hc-surface bg-white/95 border-2 border-indigo-200 rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900">
            Соедини «{current.consonant}» и «{current.vowel}»
          </h2>

          <button
            type="button"
            onClick={() => speakRussian(current.mergeCue, soundEnabled, 0.72, 'syllable')}
            aria-label={`Послушать слог ${current.syllable}`}
            className="btn-toy inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-sky-50 text-sky-900 border-2 border-b-4 border-sky-200 font-display font-extrabold hover:bg-sky-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Volume2 className="w-5 h-5 text-sky-600" />
            Слушать
          </button>
        </div>

        {/* Animated Track */}
        <div
          data-testid="syllable-merge-track"
          data-merged={merged ? 'true' : 'false'}
          className="relative bg-gradient-to-b from-sky-50/80 to-emerald-50/70 border-2 border-sky-200 rounded-3xl py-10 px-6 flex items-center justify-center overflow-hidden"
        >
          {/* Decorative track line */}
          <div
            aria-hidden="true"
            className="absolute inset-x-10 bottom-6 h-1.5 rounded-full bg-amber-200/80"
          />

          <div className="relative flex items-center justify-center">
            <div
              className={`w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-sky-500 border-2 border-b-4 border-sky-700 text-white flex items-center justify-center shadow-sm transition-transform duration-500 ease-out ${
                merged ? 'translate-x-2 rounded-r-none' : '-translate-x-10 sm:-translate-x-16'
              }`}
            >
              <span className="font-display text-5xl font-black leading-none">{current.consonant}</span>
            </div>

            {!merged && (
              <span className="font-display text-3xl font-black text-amber-500 select-none transition-opacity" aria-hidden="true">
                →
              </span>
            )}

            <div
              className={`w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-rose-500 border-2 border-b-4 border-rose-700 text-white flex items-center justify-center shadow-sm transition-transform duration-500 ease-out ${
                merged ? '-translate-x-2 rounded-l-none' : 'translate-x-10 sm:translate-x-16'
              }`}
            >
              <span className="font-display text-5xl font-black leading-none">{current.vowel}</span>
            </div>
          </div>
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
              <div className="px-5 py-3 rounded-2xl bg-amber-100 border-2 border-amber-300 text-indigo-800 font-display text-4xl font-black">
                {current.syllable}
              </div>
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

        {/* Practice Recognition: Catch the syllable */}
        <div className="border-t-2 border-slate-100 pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-xl font-black text-slate-900">
              Найди «{current.syllable}»
            </h3>
            <button
              type="button"
              onClick={() => speakRussian(current.syllable.toLowerCase(), soundEnabled, 0.78, 'syllable')}
              aria-label={`Послушать слог ${current.syllable}`}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-sky-700 hover:underline cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              Слушать
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4">
            {quizChoices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => handleChooseSyllable(choice)}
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
                {sylIdx < SYLLABLES.length - 1 ? 'Дальше' : 'Готово'}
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
