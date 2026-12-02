import React, { useEffect, useMemo, useState } from 'react';
import { Volume2, CheckCircle2, ArrowRight, RotateCcw } from 'lucide-react';
import { IllustrationKey, WORDS, WordUnit } from '../../engine/curriculum';
import { buildMissingSyllablePuzzle, LessonNumber } from '../../engine/lessons';
import { LearnerState, orderItemsBySrs } from '../../engine/mastery';
import { StoryIllustration } from '../StoryIllustration';
import { scrollPageToTop } from '../../utils/scroll';
import { playSoftChime, speakRussian } from '../../utils/speech';
import { LessonStepCompleteCard, LessonSubNav } from './LessonSubNav';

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
  snowball: 'Ком',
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
  const [activeLesson, setActiveLesson] = useState<LessonNumber>(1);
  const [completedLessons, setCompletedLessons] = useState<LessonNumber[]>([]);
  const [lessonFinished, setLessonFinished] = useState(false);

  const [wordIdx, setWordIdx] = useState(0);
  const [selectedKey, setSelectedKey] = useState<IllustrationKey | null>(null);
  const [builtSyllables, setBuiltSyllables] = useState<string[]>([]);
  const [missingChosen, setMissingChosen] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'success' | 'retry'>('idle');
  const [activeSyllableIdx, setActiveSyllableIdx] = useState<number | null>(null);
  const [startTime, setStartTime] = useState(() => Date.now());

  const current: WordUnit = orderedWords[wordIdx] ?? WORDS[0];
  const missingPuzzle = useMemo(
    () => buildMissingSyllablePuzzle(current, WORDS, wordIdx),
    [current, wordIdx]
  );

  useEffect(() => {
    if (lessonFinished) return;
    setActiveSyllableIdx(null);
    const timer = window.setTimeout(() => {
      speakRussian(current.word.toLowerCase(), soundEnabled, 0.85, 'word');
    }, 300);
    return () => window.clearTimeout(timer);
  }, [current.id, current.word, soundEnabled, activeLesson, lessonFinished]);

  useEffect(() => {
    if (activeSyllableIdx === null) return;
    const timer = window.setTimeout(() => setActiveSyllableIdx(null), 900);
    return () => window.clearTimeout(timer);
  }, [activeSyllableIdx]);

  const switchLesson = (lesson: LessonNumber) => {
    setActiveLesson(lesson);
    setLessonFinished(false);
    setWordIdx(0);
    setSelectedKey(null);
    setBuiltSyllables([]);
    setMissingChosen(null);
    setActiveSyllableIdx(null);
    setStatus('idle');
    setStartTime(Date.now());
    scrollPageToTop();
  };

  const finishCurrentLesson = () => {
    setCompletedLessons((prev) => (prev.includes(activeLesson) ? prev : [...prev, activeLesson]));
    setLessonFinished(true);
    playSoftChime('celebrate', soundEnabled);
    scrollPageToTop();
  };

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
      speakRussian('Послушай слово ещё раз!', soundEnabled, 0.9, 'sentence');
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
    if (status === 'success') return;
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
        speakRussian('Попробуй собрать слово ещё раз!', soundEnabled, 0.9, 'sentence');
        setStatus('retry');
      }
    }
  };

  const handleChooseMissingPart = (part: string) => {
    setMissingChosen(part);
    const elapsed = Date.now() - startTime;
    const isCorrect = part === missingPuzzle.missingPart;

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
      speakRussian('Послушай слово ещё раз!', soundEnabled, 0.9, 'sentence');
      setStatus('retry');
      onAttempt({
        itemId: current.id,
        label: current.word,
        level: 3,
        isCorrect: false,
        responseMs: elapsed,
      });
    }
  };

  const handleNextWord = () => {
    if (wordIdx < orderedWords.length - 1) {
      setWordIdx((i) => i + 1);
      setSelectedKey(null);
      setBuiltSyllables([]);
      setMissingChosen(null);
      setActiveSyllableIdx(null);
      setStatus('idle');
      setStartTime(Date.now());
      scrollPageToTop();
    } else {
      finishCurrentLesson();
    }
  };

  return (
    <div className="space-y-6" data-testid="level-3-stage">
      <LessonSubNav
        levelId={3}
        activeLesson={activeLesson}
        completedLessons={completedLessons}
        accent="emerald"
        onSelectLesson={switchLesson}
      />

      {lessonFinished ? (
        <LessonStepCompleteCard
          levelId={3}
          lessonNumber={activeLesson}
          onNextLesson={activeLesson < 3 ? switchLesson : undefined}
          onFinishLevel={onFinishMicroLesson}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-sky-200/80 pb-4">
            <div
              aria-label={`Слово ${wordIdx + 1} из ${orderedWords.length}`}
              className="text-lg text-slate-600 font-mono-num font-semibold"
            >
              Слово {wordIdx + 1} / {orderedWords.length}
            </div>
            <button
              type="button"
              onClick={() => speakRussian(current.word.toLowerCase(), soundEnabled, 0.85, 'word')}
              aria-label="Послушать слово целиком"
              className="btn-toy inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-100 border-2 border-b-4 border-amber-300 text-amber-950 font-display font-extrabold hover:bg-amber-200 cursor-pointer"
            >
              <Volume2 className="w-5 h-5 text-amber-800" />
              Послушать слово
            </button>
          </div>

          <div className="hc-surface bg-white/95 border-2 border-emerald-200 rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6 shadow-sm">
            {activeLesson === 1 ? (
              <>
                <div className="flex flex-col items-center text-center space-y-4">
                  <h2 className="font-display text-xl sm:text-2xl font-black text-slate-800">
                    Прочитай по слогам и выбери картинку
                  </h2>

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      {current.syllables.map((syl, i) => {
                        const isActive = activeSyllableIdx === i;
                        const isEven = i % 2 === 0;
                        return (
                          <div key={`${syl}-${i}`} className="flex flex-col items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveSyllableIdx(i);
                                speakRussian(syl.toLowerCase(), soundEnabled, 0.78, 'syllable');
                              }}
                              aria-label={`Прослушать слог ${syl}`}
                              className={`btn-toy px-5 py-3 rounded-2xl border-2 border-b-4 font-display text-4xl sm:text-5xl font-black cursor-pointer transition-transform ${
                                isEven
                                  ? 'border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100'
                                  : 'border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100'
                              } ${isActive ? 'ring-4 ring-amber-300 scale-105' : ''}`}
                            >
                              {syl}
                            </button>
                            <svg
                              viewBox="0 0 80 18"
                              className={`w-16 sm:w-20 h-4 transition-opacity ${
                                isActive ? 'opacity-100' : 'opacity-70'
                              }`}
                              aria-hidden="true"
                            >
                              <path
                                d="M6 3 Q 40 18 74 3"
                                fill="none"
                                stroke={isActive ? '#f59e0b' : isEven ? '#0284c7' : '#e11d48'}
                                strokeWidth="3.5"
                                strokeLinecap="round"
                              />
                            </svg>
                          </div>
                        );
                      })}
                    </div>
                    {status === 'success' && (
                      <div
                        data-testid="assembled-word-pill"
                        className="animate-card-pop inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-100 border border-emerald-300 font-display text-lg font-black tracking-wide"
                      >
                        {current.syllables.map((syl, i) => (
                          <React.Fragment key={`pill-${syl}-${i}`}>
                            {i > 0 && <span className="text-emerald-500">·</span>}
                            <span className={i % 2 === 0 ? 'text-sky-800' : 'text-rose-700'}>{syl}</span>
                          </React.Fragment>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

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
                            className="btn-toy inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 font-display text-sm font-extrabold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
                          >
                            Выбрать
                          </button>
                          <button
                            type="button"
                            onClick={() => speakRussian(LABELS_RU[key].toLowerCase(), soundEnabled, 0.82, 'word')}
                            aria-label={`Послушать картинку ${LABELS_RU[key]}`}
                            className="btn-toy inline-flex min-h-11 items-center gap-1 rounded-xl border-b-2 border-sky-300 bg-sky-100 px-3 py-2 text-xs font-bold text-sky-900 hover:bg-sky-200 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            Слушать
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : activeLesson === 2 ? (
              /* Lesson 2: Собери слово из слогов */
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <h2 className="font-display text-2xl font-black text-slate-900">Собери слово из слогов</h2>
                  <p className="text-sm text-slate-500">{current.meaningHint}</p>
                </div>

                <div className="max-w-xs mx-auto flex flex-col items-center gap-3">
                  <StoryIllustration
                    illustrationKey={current.illustrationKey}
                    imageSrc={current.imageSrc}
                    alt={current.meaningHint}
                    className="w-full h-36 rounded-2xl"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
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
            ) : (
              /* Lesson 3: Вставь пропавший слог */
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <h2 className="font-display text-2xl font-black text-slate-900">Вставь пропавший кусочек слова</h2>
                  <p className="text-sm text-slate-500">{current.meaningHint}</p>
                </div>

                <div className="max-w-xs mx-auto">
                  <StoryIllustration
                    illustrationKey={current.illustrationKey}
                    imageSrc={current.imageSrc}
                    alt={current.meaningHint}
                    className="w-full h-36 rounded-2xl"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 py-2">
                  {missingPuzzle.displayParts.map((part, idx) => {
                    if (part === null) {
                      const solvedSlot = status === 'success' ? missingPuzzle.missingPart : missingChosen;
                      return (
                        <div
                          key={`slot-${idx}`}
                          data-testid="missing-syllable-slot"
                          className={`min-w-[84px] h-16 px-4 rounded-2xl border-2 border-dashed flex items-center justify-center font-display text-3xl font-black ${
                            status === 'success'
                              ? 'border-emerald-500 bg-emerald-100 text-emerald-900 animate-card-pop'
                              : status === 'retry'
                                ? 'border-amber-400 bg-amber-50 text-amber-900'
                                : 'border-sky-400 bg-sky-50/50 text-sky-700'
                          }`}
                        >
                          {solvedSlot ?? '?'}
                        </div>
                      );
                    }
                    return (
                      <button
                        key={`fixed-${part}-${idx}`}
                        type="button"
                        onClick={() => speakRussian(part.toLowerCase(), soundEnabled, 0.78, 'syllable')}
                        className="btn-toy h-16 px-5 rounded-2xl border-2 border-b-4 border-sky-200 bg-white text-slate-900 font-display text-3xl font-black cursor-pointer hover:bg-sky-50"
                      >
                        {part}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4">
                  {missingPuzzle.choices.map((choice) => {
                    const isPicked = missingChosen === choice;
                    const isRight = choice === missingPuzzle.missingPart;
                    return (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => handleChooseMissingPart(choice)}
                        className={`btn-toy min-w-[96px] px-6 py-4 rounded-2xl border-2 border-b-4 font-display text-2xl font-black cursor-pointer ${
                          isPicked && isRight
                            ? 'bg-emerald-100 border-emerald-500 text-emerald-900 animate-card-pop'
                            : isPicked && !isRight
                              ? 'bg-amber-50 border-amber-400 text-amber-900 animate-gentle-wobble'
                              : 'bg-emerald-50/70 border-emerald-200 text-slate-900 hover:border-emerald-400 hover:bg-emerald-100/70'
                        }`}
                      >
                        {choice}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {status === 'success' && (
              <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-emerald-950 font-bold">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                  Верно! Слово «{current.word}» открыто!
                </div>
                <button
                  type="button"
                  onClick={handleNextWord}
                  className="btn-toy inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
                >
                  {wordIdx < orderedWords.length - 1 ? 'Дальше' : `Завершить урок ${activeLesson}`}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {status === 'retry' && (
              <div className="animate-gentle-wobble rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 text-sm text-amber-950 font-medium">
                Ещё раз! Послушай слово и проверь слоги.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
