import React, { useMemo, useState } from 'react';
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
      speakRussian(current.word.toLowerCase(), soundEnabled, 0.85);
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
    speakRussian(syl.toLowerCase(), soundEnabled, 0.82);
    const next = [...builtSyllables, syl];
    setBuiltSyllables(next);

    if (next.length === current.syllables.length) {
      const assembled = next.join('');
      const elapsed = Date.now() - startTime;
      if (assembled === current.word) {
        playSoftChime('success', soundEnabled);
        speakRussian(current.word.toLowerCase(), soundEnabled, 0.85);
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
      {/* Mode switch & progress */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="text-sm text-slate-500 font-mono-num">
          Слово {wordIdx + 1} из {orderedWords.length} · Уровень 3: Чтение со смыслом
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setMode('match');
              setStatus('idle');
              setSelectedKey(null);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'match' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Прочитай и покажи
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('build');
              setStatus('idle');
              setBuiltSyllables([]);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'build' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Составь слово
          </button>
        </div>
      </div>

      {/* Word Display with Syllable Arcs */}
      <div className="hc-surface bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col items-center text-center space-y-4">
          <div className="text-sm text-slate-500">
            {mode === 'match'
              ? 'Нажимай на слоги, если нужна подсказка, затем выбери подходящую картинку'
              : `Собери слово по подсказке: «${current.meaningHint}»`}
          </div>

          {mode === 'match' ? (
            <div className="flex flex-wrap items-center justify-center gap-3">
              {current.syllables.map((syl, i) => (
                <button
                  key={`${syl}-${i}`}
                  type="button"
                  onClick={() => {
                    speakRussian(syl.toLowerCase(), soundEnabled, 0.78);
                  }}
                  aria-label={`Прослушать слог ${syl}`}
                  className="px-5 py-3 rounded-2xl border-2 border-sky-200 bg-sky-50/60 hover:bg-sky-100 text-4xl sm:text-5xl font-extrabold text-slate-900 transition-colors cursor-pointer"
                >
                  {syl}
                </button>
              ))}
              <button
                type="button"
                onClick={() => speakRussian(current.word.toLowerCase(), soundEnabled, 0.85)}
                aria-label="Послушать слово целиком"
                className="ml-2 p-3.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <Volume2 className="w-6 h-6 text-sky-600" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <div className="min-h-[64px] min-w-[220px] px-6 py-3 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 flex items-center justify-center gap-2 text-3xl font-extrabold text-sky-700">
                {builtSyllables.length > 0 ? builtSyllables.join(' · ') : '—'}
              </div>
              <button
                type="button"
                onClick={() => {
                  setBuiltSyllables([]);
                  setStatus('idle');
                }}
                aria-label="Сбросить собранные слоги"
                className="p-3 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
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
                  className={`rounded-2xl border p-3 transition-all flex flex-col gap-2.5 ${
                    isSelected && isRight
                      ? 'border-emerald-600 ring-2 ring-emerald-500/20 bg-emerald-50/40'
                      : isSelected && !isRight
                        ? 'border-amber-500 bg-amber-50/40'
                        : 'border-slate-200 hover:border-sky-400 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectPicture(key)}
                    aria-label={`Картинка ${LABELS_RU[key]}`}
                    className="w-full text-left cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-sky-600"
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
                      className="text-sm font-bold text-slate-800 hover:text-sky-700 cursor-pointer"
                    >
                      Выбрать
                    </button>
                    <button
                      type="button"
                      onClick={() => speakRussian(LABELS_RU[key].toLowerCase(), soundEnabled, 0.82)}
                      aria-label={`Послушать картинку ${LABELS_RU[key]}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 text-xs font-semibold cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Озвучить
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
                className="w-full h-36"
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {tilePool.map((syl, i) => (
                <button
                  key={`${syl}-${i}`}
                  type="button"
                  onClick={() => handleAddTile(syl)}
                  className="px-6 py-4 rounded-xl border border-slate-300 bg-white hover:border-sky-500 hover:bg-sky-50 text-2xl font-extrabold text-slate-900 transition-colors cursor-pointer"
                >
                  {syl}
                </button>
              ))}
            </div>
          </div>
        )}

        {status === 'success' && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-emerald-950 font-semibold">
              <CheckCircle2 className="w-5 h-5 text-emerald-700" />
              Браво! Слово «{current.word}» добавлено в альбом «Я прочитал сам».
            </div>
            <button
              type="button"
              onClick={handleNextWord}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 text-white font-semibold hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              {wordIdx < orderedWords.length - 1 ? 'Следующее слово' : 'Завершить мини-урок'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {status === 'retry' && (
          <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 text-sm text-amber-950 font-medium">
            Попробуй прочитать слоги по порядку ещё раз — подсказка рядом с тобой!
          </div>
        )}
      </div>
    </div>
  );
};
