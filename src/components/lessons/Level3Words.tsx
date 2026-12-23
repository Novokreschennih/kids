import React, { useEffect, useMemo, useState } from 'react';
import { Volume2, CheckCircle2, ArrowRight, RotateCcw } from 'lucide-react';
import { IllustrationKey, WORDS, WordUnit } from '../../engine/curriculum';
import { buildMissingSyllablePuzzle, LessonNumber } from '../../engine/lessons';
import { LearnerState, orderItemsBySrs } from '../../engine/mastery';
import { StoryIllustration } from '../StoryIllustration';
import { ConceptHint } from '../ConceptHint';
import { LEVEL_CONCEPTS } from '../../engine/concepts';
import { scrollPageToTop } from '../../utils/scroll';
import { playUiChime, speakRussian } from '../../utils/speech';
import { LessonProgressDots } from './LessonProgressDots';
import { LessonStepCompleteCard, LessonSubNav } from './LessonSubNav';

interface Level3WordsProps {
  state: LearnerState;
  soundEnabled: boolean;
  autoPlayIntro: boolean;
  selectedLesson?: LessonNumber;
  completedLessons?: LessonNumber[];
  hideSubNav?: boolean;
  onSelectLesson?: (lesson: LessonNumber) => void;
  onLessonComplete?: (lesson: LessonNumber) => void;
  onBackToLessons?: () => void;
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
  dad: 'Папа',
  peony: 'Пион',
  banana: 'Банан',
  note: 'Нота',
  bow: 'Бант',
  fog: 'Туман',
  python: 'Питон',
  willow: 'Ива',
  cotton: 'Вата',
  screw: 'Винт',
  smoke: 'Дым',
  sofa: 'Диван',
  water: 'Вода',
  mint: 'Мята',
  pit: 'Яма',
  uncle: 'Дядя',
  aist: 'Аист',
  oak: 'Дуб',
  izba: 'Изба',
  ruff: 'Ёрш',
  iodine: 'Йод',
  kettle: 'Чайник',
  brush: 'Щётка',
  skirt: 'Юбка',
  eagle_owl: 'Филин',
  hill: 'Холм',
  globe: 'Глобус',
  duck: 'Утка',
  goat: 'Коза',
  hen: 'Курица',
  rooster: 'Петух',
  sheep: 'Овца',
  puppy: 'Щенок',
  kitten: 'Котёнок',
  elk: 'Лось',
  squirrel: 'Белка',
  tit: 'Синица',
  pine: 'Сосна',
  birch: 'Берёза',
  river: 'Река',
  stream: 'Ручей',
  sea: 'Море',
  mountain: 'Гора',
  field: 'Поле',
  leaf: 'Лист',
  snow: 'Снег',
  rainbow: 'Радуга',
  table: 'Стол',
  chair: 'Стул',
  window: 'Окно',
  door: 'Дверь',
  bed: 'Кровать',
  spoon: 'Ложка',
  plate: 'Тарелка',
  cup: 'Чашка',
  porridge: 'Каша',
  soup: 'Суп',
  cucumber: 'Огурец',
  bread: 'Хлеб',
  train: 'Поезд',
  carriage: 'Вагон',
  car: 'Машина',
  book: 'Книга',
  backpack: 'Рюкзак',
  hat: 'Шапка',
  scarf: 'Шарф',
  pillow: 'Подушка',
};

export const Level3Words: React.FC<Level3WordsProps> = ({
  state,
  soundEnabled,
  autoPlayIntro,
  selectedLesson,
  completedLessons: completedLessonsProp,
  hideSubNav = false,
  onSelectLesson,
  onLessonComplete,
  onBackToLessons,
  onAttempt,
  onFinishMicroLesson,
}) => {
  const orderedWords = useMemo(() => orderItemsBySrs(WORDS, state), []);
  const [activeLesson, setActiveLesson] = useState<LessonNumber>(selectedLesson ?? 1);
  const [internalCompletedLessons, setInternalCompletedLessons] = useState<LessonNumber[]>([]);
  const completedLessons = completedLessonsProp ?? internalCompletedLessons;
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
    setActiveSyllableIdx(null);
  }, [current.id, activeLesson]);

  useEffect(() => {
    if (activeSyllableIdx === null) return;
    const timer = window.setTimeout(() => setActiveSyllableIdx(null), 900);
    return () => window.clearTimeout(timer);
  }, [activeSyllableIdx]);

  useEffect(() => {
    if (selectedLesson && selectedLesson !== activeLesson) {
      setActiveLesson(selectedLesson);
      setLessonFinished(false);
      setWordIdx(0);
      setSelectedKey(null);
      setBuiltSyllables([]);
      setMissingChosen(null);
      setActiveSyllableIdx(null);
      setStatus('idle');
      setStartTime(Date.now());
    }
  }, [selectedLesson]);

  const switchLesson = (lesson: LessonNumber) => {
    setActiveLesson(lesson);
    onSelectLesson?.(lesson);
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
    setInternalCompletedLessons((prev) => (prev.includes(activeLesson) ? prev : [...prev, activeLesson]));
    onLessonComplete?.(activeLesson);
    setLessonFinished(true);
    playUiChime('celebrate');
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
      playUiChime('success');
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
      playUiChime('gentle');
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
        playUiChime('success');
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
        playUiChime('gentle');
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
      playUiChime('success');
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
      playUiChime('gentle');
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
    <div className="space-y-4 sm:space-y-6" data-testid="level-3-stage">
      {!hideSubNav && (
        <LessonSubNav
          levelId={3}
          activeLesson={activeLesson}
          completedLessons={completedLessons}
          accent="emerald"
          soundEnabled={soundEnabled}
          autoPlayIntro={autoPlayIntro}
          onSelectLesson={switchLesson}
        />
      )}

      {!lessonFinished && (
        <ConceptHint concepts={LEVEL_CONCEPTS[3] ?? []} soundEnabled={soundEnabled} compact />
      )}

      {lessonFinished ? (
        <LessonStepCompleteCard
          levelId={3}
          lessonNumber={activeLesson}
          onNextLesson={activeLesson < 3 ? switchLesson : undefined}
          onBackToLessons={onBackToLessons}
          onFinishLevel={onFinishMicroLesson}
        />
      ) : (
        <div className="hc-surface bg-gradient-to-b from-[#FFFDF9]/95 via-[#FDFBF6]/95 to-[#FBF5E6]/95 border-2 border-[#D4B47A] rounded-3xl p-4 sm:p-8 lg:p-9 max-w-5xl w-full mx-auto space-y-4 sm:space-y-6 shadow-[0_18px_48px_rgba(88,63,28,0.16)]">
          {/* Compact storybook ribbon inside the card */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EFE2C6]">
            <LessonProgressDots
              current={wordIdx + 1}
              total={orderedWords.length}
              accent="emerald"
              label={`Слово ${wordIdx + 1} из ${orderedWords.length}`}
            />
            <button
              type="button"
              onClick={() => speakRussian(current.word.toLowerCase(), soundEnabled, 0.85, 'word')}
              aria-label="Послушать слово целиком"
              className="btn-toy inline-flex min-h-11 items-center gap-2 px-3.5 sm:px-4 py-2 rounded-2xl bg-amber-100 border-2 border-b-4 border-amber-300 text-amber-950 font-display text-xs sm:text-sm font-extrabold hover:bg-amber-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-5 h-5 text-amber-800" />
              <span className="hidden sm:inline">Послушать слово</span>
              <span className="sm:hidden">Слушать</span>
            </button>
          </div>

          {activeLesson === 1 ? (
            <>
              <div className="flex flex-col items-center text-center space-y-2.5 sm:space-y-4">
                <div className="inline-flex items-center gap-2">
                  <h2 className="font-display text-lg sm:text-2xl font-black text-slate-800">
                    Прочитай по слогам и выбери картинку
                  </h2>
                  <button
                    type="button"
                    onClick={() => speakRussian('Прочитай по слогам и выбери картинку.', soundEnabled, 0.88, 'sentence')}
                    aria-label="Послушать задание"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>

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

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5">
                {pictureOptions.map((key) => {
                  const isSelected = selectedKey === key;
                  const isRight = key === current.illustrationKey;
                  return (
                    <div
                      key={key}
                      className={`relative rounded-3xl border-2 border-b-4 transition-all shadow-sm overflow-hidden ${
                        isSelected && isRight
                          ? 'border-emerald-500 ring-2 ring-emerald-400/30 bg-emerald-50/70 animate-card-pop'
                          : isSelected && !isRight
                            ? 'border-amber-400 bg-amber-50/70 animate-gentle-wobble'
                            : 'border-[#DFC99B] hover:border-sky-400 bg-[#FFFDF8] hover:-translate-y-0.5'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectPicture(key)}
                        aria-label={`Выбрать картинку ${LABELS_RU[key]}`}
                        className="w-full h-full p-2.5 sm:p-3 text-left cursor-pointer rounded-3xl focus-visible:outline-2 focus-visible:outline-sky-600"
                      >
                        <StoryIllustration
                          illustrationKey={key}
                          imageSrc={key === current.illustrationKey ? current.imageSrc : undefined}
                          alt={LABELS_RU[key]}
                          className="w-full h-28 sm:h-44 lg:h-52 rounded-2xl"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakRussian(LABELS_RU[key].toLowerCase(), soundEnabled, 0.82, 'word');
                        }}
                        aria-label={`Послушать картинку ${LABELS_RU[key]}`}
                        className="btn-toy absolute bottom-2.5 right-2.5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-sky-300 bg-[#FDFBF6]/95 text-sky-700 shadow-sm hover:bg-sky-50 cursor-pointer"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          ) : activeLesson === 2 ? (
            /* Lesson 2: Собери слово из слогов */
            <div className="space-y-4 sm:space-y-5">
              <div className="text-center space-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-black text-slate-900">Собери слово из слогов</h2>
                <div className="inline-flex items-center justify-center gap-2">
                  <p className="text-xs sm:text-sm text-slate-500">{current.meaningHint}</p>
                  <button
                    type="button"
                    onClick={() => speakRussian(current.meaningHint, soundEnabled, 0.88, 'sentence')}
                    aria-label="Послушать подсказку"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="max-w-xs mx-auto flex flex-col items-center">
                <div className="w-full rounded-3xl border-2 border-[#DFC99B] bg-[#FFFDF8] p-2 shadow-xs">
                  <StoryIllustration
                    illustrationKey={current.illustrationKey}
                    imageSrc={current.imageSrc}
                    alt={current.meaningHint}
                    className="w-full h-28 sm:h-40 lg:h-44 rounded-2xl"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <div className="min-h-[64px] min-w-[220px] px-6 py-3 rounded-2xl border-2 border-dashed border-[#D8BC91] bg-[#FFF8EB] flex items-center justify-center gap-2 font-display text-3xl font-black text-slate-900">
                  {builtSyllables.length > 0 ? builtSyllables.join(' · ') : '—'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBuiltSyllables([]);
                    setStatus('idle');
                  }}
                  aria-label="Сбросить собранные слоги"
                  className="btn-toy inline-flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-b-4 border-[#DEC79F] bg-[#FFFDF8] text-slate-600 hover:bg-[#FFF8EB] cursor-pointer"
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
                    className="btn-toy min-h-11 px-6 py-3.5 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FFFDF8] hover:border-sky-400 hover:bg-sky-50 font-display text-2xl font-black text-slate-900 cursor-pointer"
                  >
                    {syl}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Lesson 3: Вставь пропавший слог */
            <div className="space-y-4 sm:space-y-5">
              <div className="text-center space-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-black text-slate-900">Вставь пропавший кусочек слова</h2>
                <div className="inline-flex items-center justify-center gap-2">
                  <p className="text-xs sm:text-sm text-slate-500">{current.meaningHint}</p>
                  <button
                    type="button"
                    onClick={() => speakRussian(current.meaningHint, soundEnabled, 0.88, 'sentence')}
                    aria-label="Послушать подсказку"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="max-w-xs mx-auto">
                <div className="w-full rounded-3xl border-2 border-[#DFC99B] bg-[#FFFDF8] p-2 shadow-xs">
                  <StoryIllustration
                    illustrationKey={current.illustrationKey}
                    imageSrc={current.imageSrc}
                    alt={current.meaningHint}
                    className="w-full h-28 sm:h-40 lg:h-44 rounded-2xl"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 py-1">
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
                              : 'border-[#D8BC91] bg-[#FFF8EB] text-amber-800'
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
                      className="btn-toy h-16 px-5 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FFFDF8] text-slate-900 font-display text-3xl font-black cursor-pointer hover:bg-[#FFF8EB]"
                    >
                      {part}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                {missingPuzzle.choices.map((choice) => {
                  const isPicked = missingChosen === choice;
                  const isRight = choice === missingPuzzle.missingPart;
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => handleChooseMissingPart(choice)}
                      className={`btn-toy min-w-[96px] min-h-11 px-6 py-3.5 rounded-2xl border-2 border-b-4 font-display text-2xl font-black cursor-pointer ${
                        isPicked && isRight
                          ? 'bg-emerald-100 border-emerald-500 text-emerald-900 animate-card-pop'
                          : isPicked && !isRight
                            ? 'bg-amber-50 border-amber-400 text-amber-900 animate-gentle-wobble'
                            : 'bg-[#FFFDF8] border-[#DFC99B] text-slate-900 hover:border-emerald-400 hover:bg-emerald-50/70'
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
                className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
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
      )}
    </div>
  );
};
