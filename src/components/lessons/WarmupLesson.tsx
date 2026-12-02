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
import { playSoftChime, speakRussian } from '../../utils/speech';
import { StoryIllustration } from '../StoryIllustration';
import { scrollPageToTop } from '../../utils/scroll';

interface WarmupLessonProps {
  state: LearnerState;
  soundEnabled: boolean;
  autoPlayIntro: boolean;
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
};

const NON_SINGLE_SOUND_IDS = new Set(['ph_hard_sign', 'ph_soft_sign']);

export const WarmupLesson: React.FC<WarmupLessonProps> = ({
  state,
  soundEnabled,
  autoPlayIntro,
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

  useEffect(() => {
    if (!autoPlayIntro || !soundEnabled) return;
    const timer = window.setTimeout(() => {
      speakRussian('Разминка дня. Слушай задание.', soundEnabled, 0.9, 'sentence');
    }, 350);
    return () => window.clearTimeout(timer);
  }, [autoPlayIntro, soundEnabled]);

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
        speakRussian('Молодец! Верно!', soundEnabled, 0.9, 'sentence');
      }
    } else {
      playSoftChime('gentle', soundEnabled);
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

  const reasonBadge =
    currentExercise.reason === 'due'
      ? 'Повторение SRS'
      : currentExercise.reason === 'struggling'
        ? 'Закрепление'
        : 'Новое задание';

  return (
    <div className="space-y-6" data-testid="warmup-lesson-stage">
      {/* Progress & audio prompt header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-amber-200/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-100 border border-amber-300 text-xs font-extrabold text-amber-950">
            <Sparkles className="w-3.5 h-3.5 text-amber-700" />
            Разминка дня · {reasonBadge}
          </div>
          <span
            aria-label={`Задание ${stepIdx + 1} из ${queue.length}`}
            className="text-base text-slate-600 font-mono-num font-semibold"
          >
            {stepIdx + 1} / {queue.length}
          </span>
        </div>

        <button
          type="button"
          onClick={playCurrentPrompt}
          aria-label="Послушать задание"
          className="btn-toy inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-100 text-amber-950 border-2 border-b-4 border-amber-300 font-display font-extrabold hover:bg-amber-200 cursor-pointer"
        >
          <Volume2 className="w-5 h-5 text-amber-800" />
          Слушать задание
        </button>
      </div>

      {/* Main Warmup Card */}
      <div className="hc-surface bg-white/95 border-2 border-amber-200 rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6 shadow-sm">
        {/* Level 0: Auditory task */}
        {auditoryTask && (
          <div className="space-y-6">
            <div className="text-center space-y-1.5">
              <div className="text-xs font-bold text-sky-700">Игра на слух</div>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900">
                {auditoryTask.promptText}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {auditoryTask.options.map((opt) => {
                const isSelected = selectedOptionId === opt.id;
                const dotCount =
                  auditoryTask.kind === 'syllable_count'
                    ? getSyllableDotCount(opt.label, opt.audioText)
                    : 0;

                return (
                  <div
                    key={opt.id}
                    className={`rounded-3xl border-2 border-b-4 p-3 flex flex-col gap-3 transition-all ${
                      isSelected && opt.isCorrect
                        ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-400/30 animate-card-pop'
                        : isSelected && !opt.isCorrect
                          ? 'border-amber-400 bg-amber-50/70 animate-gentle-wobble'
                          : 'border-sky-200 bg-white hover:border-sky-400 hover:-translate-y-0.5'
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
                      className="w-full text-left rounded-2xl overflow-hidden cursor-pointer"
                    >
                      <StoryIllustration
                        illustrationKey={opt.iconKey}
                        alt={opt.label}
                        className="w-full h-36"
                      />
                    </button>

                    <div className="flex items-center justify-between gap-2 px-1">
                      {auditoryTask.kind === 'syllable_count' ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleChoose({
                              optionId: opt.id,
                              itemId: auditoryTask.id,
                              label: auditoryTask.word,
                              level: 0,
                              isCorrect: opt.isCorrect,
                              retryPrompt: 'Послушай ещё раз!',
                            })
                          }
                          aria-label={opt.label}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {Array.from({ length: dotCount }).map((_, idx) => (
                            <span
                              key={idx}
                              className="w-4 h-4 rounded-full bg-amber-400 border border-amber-600 inline-block"
                            />
                          ))}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            handleChoose({
                              optionId: opt.id,
                              itemId: auditoryTask.id,
                              label: auditoryTask.word,
                              level: 0,
                              isCorrect: opt.isCorrect,
                              retryPrompt: 'Послушай ещё раз!',
                            })
                          }
                          className="font-display font-extrabold text-slate-800 hover:text-sky-700 cursor-pointer"
                        >
                          Выбрать
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          speakRussian(
                            opt.audioText,
                            soundEnabled,
                            0.82,
                            auditoryTask.kind === 'syllable_count' ? 'sentence' : 'word'
                          )
                        }
                        aria-label={`Послушать ${opt.label}`}
                        className="btn-toy inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-100 text-sky-900 border-b-2 border-sky-300 text-xs font-bold hover:bg-sky-200 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        Слушать
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Level 1: Phoneme sound-catch */}
        {phonemeUnit && (
          <div className="space-y-6 text-center">
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-rose-700">Поймай звук</div>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900">
                {NON_SINGLE_SOUND_IDS.has(phonemeUnit.id)
                  ? `Найди букву «${phonemeUnit.letter}»`
                  : `Какая буква поёт звук «${phonemeUnit.soundCue}»?`}
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-4 max-w-xl mx-auto">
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
                    className={`btn-toy py-7 rounded-3xl border-2 border-b-4 font-display text-5xl font-black cursor-pointer transition-all ${
                      isSelected && isRight
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900 animate-card-pop'
                        : isSelected && !isRight
                          ? 'border-amber-400 bg-amber-50 text-amber-900 animate-gentle-wobble'
                          : 'border-sky-200 bg-sky-50/70 text-slate-900 hover:border-sky-400 hover:bg-sky-100'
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
          <div className="space-y-6 text-center">
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-indigo-700">Угадай слог на слух</div>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900">
                Послушай и нажми на нужный слог
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-4 max-w-xl mx-auto">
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
                    className={`btn-toy py-6 rounded-3xl border-2 border-b-4 font-display text-4xl font-black cursor-pointer transition-all ${
                      isSelected && isRight
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900 animate-card-pop'
                        : isSelected && !isRight
                          ? 'border-amber-400 bg-amber-50 text-amber-900 animate-gentle-wobble'
                          : 'border-indigo-200 bg-indigo-50/70 text-indigo-950 hover:border-indigo-400 hover:bg-indigo-100'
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
          <div className="space-y-6">
            <div className="text-center space-y-3">
              <div className="text-xs font-bold text-emerald-700">Прочитай слово по слогам</div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {wordUnit.syllables.map((syl, i) => (
                  <button
                    key={`${syl}-${i}`}
                    type="button"
                    onClick={() => speakRussian(syl.toLowerCase(), soundEnabled, 0.78, 'syllable')}
                    className={`btn-toy px-4 py-2.5 rounded-2xl border-2 border-b-4 font-display text-3xl sm:text-4xl font-black cursor-pointer ${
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {wordChoices.map((key) => {
                const isSelected = selectedOptionId === key;
                const isRight = key === wordUnit.illustrationKey;
                return (
                  <div
                    key={key}
                    className={`rounded-3xl border-2 border-b-4 p-3 flex flex-col gap-2.5 transition-all ${
                      isSelected && isRight
                        ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-400/30 animate-card-pop'
                        : isSelected && !isRight
                          ? 'border-amber-400 bg-amber-50/70 animate-gentle-wobble'
                          : 'border-sky-200 bg-white hover:border-sky-400 hover:-translate-y-0.5'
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
                      aria-label={`Картинка ${LABELS_RU[key]}`}
                      className="w-full rounded-2xl overflow-hidden cursor-pointer"
                    >
                      <StoryIllustration
                        illustrationKey={key}
                        imageSrc={key === wordUnit.illustrationKey ? wordUnit.imageSrc : undefined}
                        alt={LABELS_RU[key]}
                        className="w-full h-36"
                      />
                    </button>
                    <div className="flex items-center justify-between gap-2 px-1">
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
          </div>
        )}

        {status === 'success' && (
          <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-emerald-950 font-bold">
              <CheckCircle2 className="w-5 h-5 text-emerald-700" />
              Молодец! +5 XP для Умки!
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="btn-toy inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
            >
              {stepIdx < queue.length - 1 ? 'Дальше' : 'Завершить разминку'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {status === 'retry' && (
          <div className="animate-gentle-wobble rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 text-sm text-amber-950 font-medium">
            Почти! Нажми «Слушать задание» и попробуй ещё разок.
          </div>
        )}
      </div>
    </div>
  );
};
