import React, { useMemo, useState } from 'react';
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
  const distractors = orderedSyllables.filter((s) => s.id !== current.id).slice(0, 2);
  const quizChoices = [current, ...distractors].sort((a, b) => a.syllable.localeCompare(b.syllable, 'ru'));

  const handleMerge = () => {
    setMerged(true);
    speakRussian(current.mergeCue, soundEnabled, 0.72);
  };

  const handleResetMerge = () => {
    setMerged(false);
  };

  const handleChooseSyllable = (chosen: SyllableUnit) => {
    const elapsed = Date.now() - startTime;
    speakRussian(chosen.syllable.toLowerCase(), soundEnabled, 0.8);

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
      {/* Syllable quick selector */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4">
        <span className="text-xs font-medium text-slate-500 mr-2">Слоги-слияния:</span>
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
            className={`px-3 py-1.5 rounded-lg text-sm font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              idx === sylIdx
                ? 'bg-sky-600 text-white border-sky-700'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
            }`}
          >
            {s.syllable}
          </button>
        ))}
      </div>

      {/* Visual Syllable Merging Stage */}
      <div className="hc-surface bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500">
              Слогослияние · Тянем первый звук, пока он не встретит гласный
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mt-1">
              Соедини «{current.consonant}» и «{current.vowel}» в слог
            </h2>
          </div>

          <button
            type="button"
            onClick={() => speakRussian(current.mergeCue, soundEnabled, 0.72)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 text-slate-800 font-semibold hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Volume2 className="w-5 h-5 text-sky-600" />
            Послушать образец
          </button>
        </div>

        {/* Animated Track */}
        <div
          data-testid="syllable-merge-track"
          data-merged={merged ? 'true' : 'false'}
          className="relative bg-slate-50 border border-slate-200 rounded-2xl py-10 px-6 flex items-center justify-center overflow-hidden"
        >
          <div className="flex items-center justify-center">
            <div
              className={`w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-sky-600 text-white flex flex-col items-center justify-center shadow-sm transition-transform duration-500 ease-out ${
                merged ? 'translate-x-2 rounded-r-none' : '-translate-x-10 sm:-translate-x-16'
              }`}
            >
              <span className="text-5xl font-extrabold leading-none">{current.consonant}</span>
              <span className="text-[11px] opacity-85 mt-1">Согласный</span>
            </div>

            {!merged && (
              <span className="text-2xl font-bold text-slate-400 select-none transition-opacity" aria-hidden="true">
                →
              </span>
            )}

            <div
              className={`w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-red-600 text-white flex flex-col items-center justify-center shadow-sm transition-transform duration-500 ease-out ${
                merged ? '-translate-x-2 rounded-l-none' : 'translate-x-10 sm:translate-x-16'
              }`}
            >
              <span className="text-5xl font-extrabold leading-none">{current.vowel}</span>
              <span className="text-[11px] opacity-85 mt-1">Гласный</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4">
          {!merged ? (
            <button
              type="button"
              onClick={handleMerge}
              className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-sky-600 text-white text-lg font-bold hover:bg-sky-700 transition-colors cursor-pointer"
            >
              <Merge className="w-5 h-5" />
              Соединить в слог
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-4">
              <div className="text-2xl font-extrabold text-slate-900">
                Получился слог: <span className="text-sky-700">{current.syllable}</span>
              </div>
              <button
                type="button"
                onClick={handleResetMerge}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Разъединить
              </button>
            </div>
          )}
        </div>

        {/* Practice Recognition: Catch the syllable */}
        <div className="border-t border-slate-200 pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-slate-900">
              Поймай слог «{current.syllable}» среди других:
            </h3>
            <button
              type="button"
              onClick={() => speakRussian(current.syllable.toLowerCase(), soundEnabled, 0.78)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:underline cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              Озвучить слог
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4">
            {quizChoices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => handleChooseSyllable(choice)}
                className="h-20 rounded-2xl border border-slate-200 bg-slate-50 hover:border-sky-500 hover:bg-sky-50 text-3xl font-extrabold text-slate-900 transition-colors cursor-pointer"
              >
                {choice.syllable}
              </button>
            ))}
          </div>

          {quizState === 'correct' && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                Отлично! Слог «{current.syllable}» освоен.
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 text-white font-semibold hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                {sylIdx < SYLLABLES.length - 1 ? 'Следующий слог' : 'Завершить мини-урок'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {quizState === 'retry' && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 text-sm text-amber-950 font-medium">
              Не страшно! Потяни первый звук и посмотри на гласную на конце слога.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
