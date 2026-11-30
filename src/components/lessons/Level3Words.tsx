import React, { useEffect, useMemo, useState } from 'react';
import { Volume2, CheckCircle2, ArrowRight, RotateCcw } from 'lucide-react';
import { IllustrationKey, WORDS, WordUnit } from '../../engine/curriculum';
import { LearnerState, orderItemsBySrs } from '../../engine/mastery';
import { StoryIllustration } from '../StoryIllustration';
import { playSoftChime, speakRussian } from '../../utils/speech';

interface Level3WordsProps {
  state: LearnerState;
  soundEnabled: boolean;
  onAttempt: (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    unlockedWord?: string;
    errorPattern?: 'meaning_skip';
  }) => void;
  onFinishMicroLesson: () => void;
}

const LABELS_RU: Record<IllustrationKey, string> = {
  soap: 'Мыло',
  moon: 'Луна',
  lemon: 'Лимон',
  mom: 'Мама',
  frame: 'Рама',
  milk: 'Молоко',
  cat: 'Кот',
  house: 'Дом',
  sun: 'Солнце',
  fish: 'Рыба',
  ball: 'Мяч',
  fox: 'Лиса',
  burrow: 'Нора',
  forest: 'Лес',
  umbrella: 'Зонт',
};

export const Level3Words: React.FC<Level3WordsProps> = ({
  state,
  soundEnabled,
  onAttempt,
  onFinishMicroLesson,
}) => {
  const orderedWords = useMemo(() => orderItemsBySrs(WORDS, state), []);
  const [wordIdx, setWordIdx] = useState(0);
  const [mode, setMode] = useState<'match' | 'build'>('match');
  const [selectedKey, setSelectedKey] = useState<IllustrationKey | null>(null);
  const [builtSyllables, setBuiltSyllables] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'success' | 'retry'>('idle');
  const [startTime, setStartTime] = useState(() => Date.now());

  const current: WordUnit = orderedWords[wordIdx] ?? WORDS[0];

  useEffect(() => {
    const timer = window.setTimeout(() => {
      speakRussian(current.word.toLowerCase(), soundEnabled, 0.85, 'word');
    }, 300);
    return () => window.clearTimeout(timer);
  }, [current.id, current.word, soundEnabled]);

  const pictureOptions: IllustrationKey[] = [
    current.illustrationKey,
    ...current.distractorKeys.slice(0, 2),
  ].sort((a, b) => a.localeCompare(b));

  const extraSyllable = orderedWords[(wordIdx + 1) % orderedWords.length].syllables[0] ?? 'СА';
  const tilePool = [...current.syllables, extraSyllable].sort((a, b) => a.localeCompare(b, 'ru'));

  const handleSelectPicture = (key: IllustrationKey) => {
    setSelectedKey(key);
    const elapsed = Date.now() - startTime;
    const isCorrect = key === current.illustrationKey;

    if (isCorrect) {
      playSoftChime('success', soundEnabled);
      speakRussian(current.word.toLowerCase(), soundEnabled, 0.85, 'word');
      setStatus('success');
      onAttempt({
        itemId: current.id,
        label: current.word,
        level: 3,
        isCorrect: true,
        responseMs: elapsed,
        unlockedWord: current.word,
      });
    } else {
      playSoftChime('gentle', soundEnabled);
      setStatus('retry');
      onAttempt({
        itemId: current.id,
        label: current.word,
        level: 3,
        isCorrect: false,
        responseMs: elapsed,
        errorPattern: 'meaning_skip',
      });
    }
  };

  const handleAddTile = (syl: string) => {
    speakRussian(syl.toLowerCase(), soundEnabled, 0.82, 'syllable');
    const next = [...builtSyllables, syl];
    setBuiltSyllables(next);

    if (next.length === current.syllables.length) {
      const assembled = next.join('');
      const elapsed = Date.now() - startTime;
      if (assembled === current.word) {
        playSoftChime('success', soundEnabled);
        speakRussian(current.word.toLowerCase(), soundEnabled, 0.85, 'word');
        setStatus('success');
        onAttempt({
          itemId: current.id,
          label: current.word,
          level: 3,
          isCorrect: true,
          responseMs: elapsed,
          unlockedWord: current.word,
        });
      } else {
        playSoftChime('gentle', soundEnabled);
        setStatus('retry');
      }
    }
  };

  const handleNextWord = () => {
    if (wordIdx < orderedWords.length - 1) {
      setWordIdx((i) => i + 1);
      setSelectedKey(null);
      setBuiltSyllables([]);
      setStatus('idle');
      setStartTime(Date.now());
    } else {
      onFinishMicroLesson();
    }
  };

  return (
    <div className="space-y-6" data-testid="level-3-stage">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-sky-200/80 pb-4">
        <div
          aria-label={`Слово ${wordIdx + 1} из ${orderedWords.length}`}
          className="text-lg text-slate-600 font-mono-num font-semibold"
        >
          {wordIdx + 1} / {orderedWords.length}
        </div>
        <div className="flex items-center gap-1 p-1.5 bg-white/90 border border-sky-200 rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setMode('match');
              setStatus('idle');
              setSelectedKey(null);
            }}
            aria-label="Прочитать слово и выбрать картинку"
            className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'match' ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-600 hover:text-emerald-700'
            }`}
          >
            Картинки
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('build');
              setStatus('idle');
              setBuiltSyllables([]);
            }}
            aria-label="Собрать слово из слогов"
            className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'build' ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-600 hover:text-emerald-700'
            }`}
          >
            Собери
          </button>
        </div>
      </div>

      {/* Word Display with Syllable Blocks */}
      <div className="hc-surface bg-white/95 border-2 border-emerald-200 rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6 shadow-sm">
        <div className="flex flex-col items-center text-center space-y-4">
          <h2 className="font-display text-xl font-black text-slate-800">
            {mode === 'match' ? 'Выбери картинку' : 'Собери слово'}
          </h2>

          {mode === 'match' ? (
            <div className="flex flex-wrap items-center justify-center gap-3">
              {current.syllables.map((syl, i) => (
                <button
                  key={`${syl}-${i}`}
                  type="button"
                  onClick={() => {
                    speakRussian(syl.toLowerCase(), soundEnabled, 0.78, 'syllable');
                  }}
                  aria-label={`Прослушать слог ${syl}`}
                  className={`btn-toy px-5 py-3 rounded-2xl border-2 border-b-4 font-display text-4xl sm:text-5xl font-black cursor-pointer ${
                    i % 2 === 0
                      ? 'border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100'
                      : 'border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100'
                  }`}
                >
                  {syl}
                </button>
              ))}
              <button
                type="button"
                onClick={() => speakRussian(current.word.toLowerCase(), soundEnabled, 0.85, 'word')}
                aria-label="Послушать слово целиком"
                className="btn-toy ml-2 p-3.5 rounded-2xl bg-amber-100 border-2 border-b-4 border-amber-300 text-amber-900 hover:bg-amber-200 cursor-pointer"
              >
                <Volume2 className="w-6 h-6 text-amber-800" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <div className="min-h-[68px] min-w-[230px] px-6 py-3 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 flex items-center justify-center gap-2 font-display text-3xl font-black text-emerald-800">
                {builtSyllables.length > 0 ? builtSyllables.join(' · ') : '—'}
              </div>
              <button
                type="button"
                onClick={() => {
                  setBuiltSyllables([]);
                  setStatus('idle');
                }}
                aria-label="Сбросить собранные слоги"
                className="btn-toy p-3 rounded-2xl border-2 border-b-4 border-slate-300 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        {mode === 'match' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {pictureOptions.map((key) => {
              const isSelected = selectedKey === key;
              const isRight = key === current.illustrationKey;
              return (
                <div
                  key={key}
                  className={`rounded-3xl border-2 border-b-4 p-3 transition-all flex flex-col gap-2.5 ${
                    isSelected && isRight
                      ? 'border-emerald-500 ring-2 ring-emerald-400/30 bg-emerald-50/60 animate-card-pop'
                      : isSelected && !isRight
                        ? 'border-amber-400 bg-amber-50/60 animate-gentle-wobble'
                        : 'border-sky-200 hover:border-sky-400 bg-white hover:-translate-y-0.5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectPicture(key)}
                    aria-label={`Картинка ${LABELS_RU[key]}`}
                    className="w-full text-left cursor-pointer rounded-2xl overflow-hidden focus-visible:outline-2 focus-visible:outline-sky-600"
                  >
                    <StoryIllustration
                      illustrationKey={key}
                      imageSrc={key === current.illustrationKey ? current.imageSrc : undefined}
                      alt={LABELS_RU[key]}
                      className="w-full h-40"
                    />
                  </button>
                  <div className="flex items-center justify-between gap-2 px-1">
                    <button
                      type="button"
                      onClick={() => handleSelectPicture(key)}
                      className="font-display text-base font-extrabold text-slate-800 hover:text-sky-700 cursor-pointer"
                    >
                      Выбрать
                    </button>
                    <button
                      type="button"
                      onClick={() => speakRussian(LABELS_RU[key].toLowerCase(), soundEnabled, 0.82, 'word')}
                      aria-label={`Послушать картинку ${LABELS_RU[key]}`}
                      className="btn-toy inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-100 text-sky-900 border-b-2 border-sky-300 hover:bg-sky-200 text-xs font-bold cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Слушать
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="max-w-xs mx-auto">
              <StoryIllustration
                illustrationKey={current.illustrationKey}
                imageSrc={current.imageSrc}
                alt={current.meaningHint}
                className="w-full h-36 rounded-2xl"
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {tilePool.map((syl, i) => (
                <button
                  key={`${syl}-${i}`}
                  type="button"
                  onClick={() => handleAddTile(syl)}
                  className="btn-toy px-6 py-4 rounded-2xl border-2 border-b-4 border-sky-300 bg-sky-50 hover:border-sky-500 hover:bg-sky-100 font-display text-2xl font-black text-slate-900 cursor-pointer"
                >
                  {syl}
                </button>
              ))}
            </div>
          </div>
        )}

        {status === 'success' && (
          <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-emerald-950 font-bold">
              <CheckCircle2 className="w-5 h-5 text-emerald-700" />
              Верно!
            </div>
            <button
              type="button"
              onClick={handleNextWord}
              className="btn-toy inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
            >
              {wordIdx < orderedWords.length - 1 ? 'Дальше' : 'Готово'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {status === 'retry' && (
          <div className="animate-gentle-wobble rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 text-sm text-amber-950 font-medium">
            Ещё раз
          </div>
        )}
      </div>
    </div>
  );
};
