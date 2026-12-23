import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Sparkles, Volume2 } from 'lucide-react';
import {
  AUDITORY_TASKS,
  IllustrationKey,
  PHONEMES,
  SYLLABLES,
  WORDS,
} from '../../engine/curriculum';
import {
  buildDailyWarmupQueue,
  ErrorPatternId,
  getSyllableDotCount,
  LearnerState,
  WarmupExercise,
} from '../../engine/mastery';
import { playUiChime, speakRussian } from '../../utils/speech';
import { nextPraisePhrase } from '../../utils/praise';
import { StoryIllustration } from '../StoryIllustration';
import { FireflyIcon } from '../FireflyIcon';
import { scrollPageToTop } from '../../utils/scroll';
import { LessonProgressDots } from './LessonProgressDots';

interface WarmupLessonProps {
  state: LearnerState;
  soundEnabled: boolean;
  onAttempt: (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    errorPattern?: ErrorPatternId;
    unlockedWord?: string;
  }) => void;
  onFinishWarmup: (solvedCount: number) => void;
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

const NON_SINGLE_SOUND_IDS = new Set(['ph_hard_sign', 'ph_soft_sign']);

export const WarmupLesson: React.FC<WarmupLessonProps> = ({
  state,
  soundEnabled,
  onAttempt,
  onFinishWarmup,
}) => {
  const queue = useMemo<WarmupExercise[]>(() => buildDailyWarmupQueue(state, Date.now(), 5), []);
  const [stepIdx, setStepIdx] = useState(0);
  const [status, setStatus] = useState<'idle' | 'success' | 'retry'>('idle');
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [solvedCount, setSolvedCount] = useState(0);
  const [startTime, setStartTime] = useState(() => Date.now());
  const retryTimerRef = useRef<number | null>(null);

  const currentExercise = queue[stepIdx] ?? queue[0];

  const auditoryTask =
    currentExercise?.kind === 'auditory'
      ? AUDITORY_TASKS.find((t) => t.id === currentExercise.id) ?? AUDITORY_TASKS[0]
      : null;
  const auditoryOptionGridClass =
    auditoryTask?.kind === 'syllable_count'
      ? 'grid-cols-3'
      : auditoryTask && auditoryTask.options.length === 4
        ? 'grid-cols-2 sm:grid-cols-4'
        : 'grid-cols-3';

  const phonemeUnit =
    currentExercise?.kind === 'phoneme'
      ? PHONEMES.find((p) => p.id === currentExercise.id) ?? PHONEMES[0]
      : null;

  const syllableUnit =
    currentExercise?.kind === 'syllable'
      ? SYLLABLES.find((s) => s.id === currentExercise.id) ?? SYLLABLES[0]
      : null;

  const wordUnit =
    currentExercise?.kind === 'word'
      ? WORDS.find((w) => w.id === currentExercise.id) ?? WORDS[0]
      : null;

  const phonemeChoices = useMemo(() => {
    if (!phonemeUnit) return [];
    const idx = PHONEMES.findIndex((p) => p.id === phonemeUnit.id);
    const distractors = [
      PHONEMES[(idx + 2) % PHONEMES.length],
      PHONEMES[(idx + 5) % PHONEMES.length],
    ].filter((p) => p.id !== phonemeUnit.id);
    return [phonemeUnit, ...distractors.slice(0, 2)].sort((a, b) =>
      a.letter.localeCompare(b.letter, 'ru')
    );
  }, [phonemeUnit]);

  const syllableChoices = useMemo(() => {
    if (!syllableUnit) return [];
    const idx = SYLLABLES.findIndex((s) => s.id === syllableUnit.id);
    const distractors = [
      SYLLABLES[(idx + 3) % SYLLABLES.length],
      SYLLABLES[(idx + 7) % SYLLABLES.length],
    ].filter((s) => s.id !== syllableUnit.id);
    return [syllableUnit, ...distractors.slice(0, 2)].sort((a, b) =>
      a.syllable.localeCompare(b.syllable, 'ru')
    );
  }, [syllableUnit]);

  const wordChoices = useMemo(() => {
    if (!wordUnit) return [];
    return [wordUnit.illustrationKey, ...wordUnit.distractorKeys.slice(0, 2)].sort((a, b) =>
      a.localeCompare(b)
    );
  }, [wordUnit]);

  const playCurrentPrompt = () => {
    if (!currentExercise) return;
    if (auditoryTask) {
      speakRussian(auditoryTask.promptAudio, soundEnabled, 0.85, 'sentence');
    } else if (phonemeUnit) {
      const prompt = NON_SINGLE_SOUND_IDS.has(phonemeUnit.id)
        ? `Найди букву ${phonemeUnit.letter}`
        : `Найди звук ${phonemeUnit.soundCue}`;
      speakRussian(prompt, soundEnabled, 0.85, 'sentence');
    } else if (syllableUnit) {
      speakRussian(syllableUnit.syllable.toLowerCase(), soundEnabled, 0.78, 'syllable');
    } else if (wordUnit) {
      speakRussian(wordUnit.word.toLowerCase(), soundEnabled, 0.85, 'word');
    }
  };

  useEffect(() => {
    setSelectedOptionId(null);
    setStatus('idle');
    setStartTime(Date.now());
    return () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, [stepIdx, currentExercise?.id]);

  const handleChoose = (params: {
    optionId: string;
    itemId: string;
    label: string;
    level: 0 | 1 | 2 | 3;
    isCorrect: boolean;
    errorPattern?: ErrorPatternId;
    unlockedWord?: string;
    retryPrompt: string;
    successAudio?: { text: string; kind: 'phoneme' | 'syllable' | 'word' | 'sentence' };
  }) => {
    if (status === 'success') return;
    setSelectedOptionId(params.optionId);
    const responseMs = Date.now() - startTime;

    onAttempt({
      itemId: params.itemId,
      label: params.label,
      level: params.level,
      isCorrect: params.isCorrect,
      responseMs,
      errorPattern: params.isCorrect ? undefined : params.errorPattern,
      unlockedWord: params.unlockedWord,
    });

    if (params.isCorrect) {
      setSolvedCount((c) => c + 1);
      setStatus('success');
      if (params.successAudio) {
        speakRussian(params.successAudio.text, soundEnabled, 0.86, params.successAudio.kind);
      } else {
        speakRussian(nextPraisePhrase(), soundEnabled, 0.92, 'sentence');
      }
    } else {
      playUiChime('gentle');
      setStatus('retry');
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
      retryTimerRef.current = window.setTimeout(() => {
        speakRussian(params.retryPrompt, soundEnabled, 0.9, 'sentence');
      }, 280);
    }
  };

  const handleNext = () => {
    if (stepIdx < queue.length - 1) {
      setStepIdx((i) => i + 1);
    } else {
      onFinishWarmup(solvedCount);
    }
    scrollPageToTop();
  };

  if (!currentExercise) {
    return null;
  }

  const reasonLabel =
    currentExercise.reason === 'due'
      ? 'Повторяем вместе'
      : currentExercise.reason === 'struggling'
        ? 'Закрепляем'
        : 'Новое задание';

  return (
    <div data-testid="warmup-lesson-stage" className="w-full">
      <div className="hc-surface bg-gradient-to-b from-[#FFFDF9]/95 via-[#FDFBF6]/95 to-[#FBF5E6]/95 border-2 border-[#D4B47A] rounded-3xl p-4 sm:p-8 lg:p-9 max-w-5xl mx-auto space-y-4 sm:space-y-6 shadow-[0_18px_48px_rgba(88,63,28,0.16)]">
        {/* Compact storybook ribbon inside the card */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EFE2C6]">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <LessonProgressDots
              current={stepIdx + 1}
              total={queue.length}
              accent="amber"
              label={`Задание ${stepIdx + 1} из ${queue.length}`}
            />
          </div>

          <button
            type="button"
            onClick={playCurrentPrompt}
            aria-label="Послушать задание"
            className="btn-toy inline-flex min-h-11 items-center gap-2 px-3.5 sm:px-4 py-2 rounded-2xl bg-amber-100 text-amber-950 border-2 border-b-4 border-amber-300 font-display text-sm font-extrabold hover:bg-amber-200 cursor-pointer shrink-0"
          >
            <Volume2 className="w-5 h-5 text-amber-800" />
            <span className="hidden sm:inline">Слушать задание</span>
            <span className="sm:hidden">Слушать</span>
          </button>
        </div>

        {/* Level 0: Auditory task */}
        {auditoryTask && (
          <div className="space-y-4">
            <div className="text-center space-y-1">
              <div className="text-xs font-extrabold text-sky-700">{reasonLabel} · На слух</div>
              <h2 className="font-display text-xl sm:text-3xl font-black text-slate-900">
                {auditoryTask.promptText}
              </h2>
            </div>

            <div className={`grid gap-3 sm:gap-5 ${auditoryOptionGridClass}`}>
              {auditoryTask.options.map((opt) => {
                const isSelected = selectedOptionId === opt.id;
                const dotCount =
                  auditoryTask.kind === 'syllable_count'
                    ? getSyllableDotCount(opt.label, opt.audioText)
                    : 0;

                return (
                  <div
                    key={opt.id}
                    className={`relative rounded-3xl border-2 border-b-4 transition-all shadow-sm overflow-hidden ${
                      isSelected && opt.isCorrect
                        ? 'border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-400/30 animate-card-pop'
                        : isSelected && !opt.isCorrect
                          ? 'border-amber-400 bg-amber-50/80 animate-gentle-wobble'
                          : 'border-[#DFC99B] bg-[#FFFDF8] hover:border-sky-400 hover:-translate-y-0.5'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleChoose({
                          optionId: opt.id,
                          itemId: auditoryTask.id,
                          label: auditoryTask.word,
                          level: 0,
                          isCorrect: opt.isCorrect,
                          errorPattern: 'meaning_skip',
                          retryPrompt: 'Послушай ещё раз!',
                        })
                      }
                      aria-label={`Выбрать ${opt.label}`}
                      className="w-full h-full p-2.5 sm:p-3 flex flex-col gap-2 text-left rounded-3xl cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      <StoryIllustration
                        illustrationKey={opt.iconKey}
                        alt={opt.label}
                        className="w-full h-28 sm:h-44 lg:h-52 rounded-2xl"
                      />
                      {auditoryTask.kind === 'syllable_count' && (
                        <div className="flex items-center gap-1.5 px-1 pr-12 py-1" aria-hidden="true">
                          {Array.from({ length: dotCount }).map((_, idx) => (
                            <span
                              key={idx}
                              className="w-4 h-4 rounded-full bg-amber-400 border border-amber-600 inline-block"
                            />
                          ))}
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakRussian(
                          opt.audioText,
                          soundEnabled,
                          0.82,
                          auditoryTask.kind === 'syllable_count' ? 'sentence' : 'word'
                        );
                      }}
                      aria-label={`Послушать ${opt.label}`}
                      className="btn-toy absolute bottom-2.5 right-2.5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-sky-300 bg-[#FDFBF6]/95 text-sky-700 shadow-sm hover:bg-sky-50 cursor-pointer"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Level 1: Phoneme sound-catch */}
        {phonemeUnit && (
          <div className="space-y-5 text-center">
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-rose-700">{reasonLabel} · Звуки</div>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900">
                {NON_SINGLE_SOUND_IDS.has(phonemeUnit.id)
                  ? `Найди букву «${phonemeUnit.letter}»`
                  : `Какая буква поёт звук «${phonemeUnit.soundCue}»?`}
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4 max-w-xl mx-auto">
              {phonemeChoices.map((choice) => {
                const isSelected = selectedOptionId === choice.id;
                const isRight = choice.id === phonemeUnit.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() =>
                      handleChoose({
                        optionId: choice.id,
                        itemId: phonemeUnit.id,
                        label: phonemeUnit.letter,
                        level: 1,
                        isCorrect: isRight,
                        errorPattern: 'letter_name_trap',
                        retryPrompt: 'Послушай ещё раз!',
                        successAudio: { text: phonemeUnit.soundCue, kind: 'phoneme' },
                      })
                    }
                    className={`btn-toy py-5 sm:py-7 rounded-3xl border-2 border-b-4 font-display text-4xl sm:text-5xl font-black cursor-pointer transition-all ${
                      isSelected && isRight
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900 animate-card-pop'
                        : isSelected && !isRight
                          ? 'border-amber-400 bg-amber-50 text-amber-900 animate-gentle-wobble'
                          : 'border-[#DFC99B] bg-[#FFFDF8] text-slate-900 hover:border-sky-400 hover:bg-sky-50'
                    }`}
                  >
                    {choice.letter}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Level 2: Syllable match */}
        {syllableUnit && (
          <div className="space-y-5 text-center">
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-indigo-700">{reasonLabel} · Слоги</div>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900">
                Послушай и нажми на нужный слог
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4 max-w-xl mx-auto">
              {syllableChoices.map((choice) => {
                const isSelected = selectedOptionId === choice.id;
                const isRight = choice.id === syllableUnit.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() =>
                      handleChoose({
                        optionId: choice.id,
                        itemId: syllableUnit.id,
                        label: syllableUnit.syllable,
                        level: 2,
                        isCorrect: isRight,
                        errorPattern: 'syllable_pause',
                        retryPrompt: 'Послушай ещё раз!',
                        successAudio: { text: syllableUnit.syllable.toLowerCase(), kind: 'syllable' },
                      })
                    }
                    className={`btn-toy py-4 sm:py-6 rounded-3xl border-2 border-b-4 font-display text-3xl sm:text-4xl font-black cursor-pointer transition-all ${
                      isSelected && isRight
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900 animate-card-pop'
                        : isSelected && !isRight
                          ? 'border-amber-400 bg-amber-50 text-amber-900 animate-gentle-wobble'
                          : 'border-indigo-200 bg-[#FFFDF8] text-indigo-950 hover:border-indigo-400 hover:bg-indigo-50'
                    }`}
                  >
                    {choice.syllable}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Level 3: Word-picture match */}
        {wordUnit && (
          <div className="space-y-4 sm:space-y-5">
            <div className="text-center space-y-2.5">
              <div className="text-xs font-extrabold text-emerald-700">{reasonLabel} · Прочитай слово</div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {wordUnit.syllables.map((syl, i) => (
                  <button
                    key={`${syl}-${i}`}
                    type="button"
                    onClick={() => speakRussian(syl.toLowerCase(), soundEnabled, 0.78, 'syllable')}
                    className={`btn-toy px-4 py-2 rounded-2xl border-2 border-b-4 font-display text-3xl sm:text-4xl font-black cursor-pointer ${
                      i % 2 === 0
                        ? 'border-sky-300 bg-sky-50 text-sky-900'
                        : 'border-rose-300 bg-rose-50 text-rose-900'
                    }`}
                  >
                    {syl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5">
              {wordChoices.map((key) => {
                const isSelected = selectedOptionId === key;
                const isRight = key === wordUnit.illustrationKey;
                return (
                  <div
                    key={key}
                    className={`relative rounded-3xl border-2 border-b-4 transition-all shadow-sm overflow-hidden ${
                      isSelected && isRight
                        ? 'border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-400/30 animate-card-pop'
                        : isSelected && !isRight
                          ? 'border-amber-400 bg-amber-50/80 animate-gentle-wobble'
                          : 'border-[#DFC99B] bg-[#FFFDF8] hover:border-sky-400 hover:-translate-y-0.5'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleChoose({
                          optionId: key,
                          itemId: wordUnit.id,
                          label: wordUnit.word,
                          level: 3,
                          isCorrect: isRight,
                          errorPattern: 'meaning_skip',
                          unlockedWord: isRight ? wordUnit.word : undefined,
                          retryPrompt: 'Послушай слово ещё раз!',
                          successAudio: { text: wordUnit.word.toLowerCase(), kind: 'word' },
                        })
                      }
                      aria-label={`Выбрать картинку ${LABELS_RU[key]}`}
                      className="w-full h-full p-2.5 sm:p-3 text-left rounded-3xl cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                      <StoryIllustration
                        illustrationKey={key}
                        imageSrc={key === wordUnit.illustrationKey ? wordUnit.imageSrc : undefined}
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
          </div>
        )}

        {status === 'success' && (
          <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-emerald-950 font-bold">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              <FireflyIcon className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
              <span>Молодец! +5 светлячков для Умки!</span>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
            >
              {stepIdx < queue.length - 1 ? 'Дальше' : 'Завершить разминку'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {status === 'retry' && (
          <div className="animate-gentle-wobble rounded-2xl bg-amber-50 border-2 border-amber-300 p-3.5 text-sm text-amber-950 font-semibold text-center">
            Почти! Нажми на звук и попробуй ещё разок.
          </div>
        )}
      </div>
    </div>
  );
};
