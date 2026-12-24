import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lock,
  Play,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  buildPilotLessonContent,
  canAdvancePrimerStep,
  canSelectPrimerStepTab,
  PILOT_LESSON_COUNT,
  type PrimerLessonStep,
  type PrimerTaskRound,
} from '../../engine/primerCourse';
import { getLetterIntro } from '../../engine/letterIntros';
import { ErrorPatternId, LearnerState } from '../../engine/mastery';
import { scrollPageToTop } from '../../utils/scroll';
import { playUiChime, speakRussian, stopActiveSpeech } from '../../utils/speech';
import { nextPraisePhrase } from '../../utils/praise';
import { ConfettiBurst } from '../ConfettiBurst';
import { PrimerInstruction } from '../PrimerInstruction';
import { StoryIllustration } from '../StoryIllustration';
import { UmkaAvatar } from '../UmkaAvatar';
import { LetterTraceCanvas } from './LetterTraceCanvas';
import { PrimerLessonIntro } from './PrimerLessonIntro';

const STEP_EMOJI: Record<PrimerLessonStep['id'], string> = {
  sound: '👂',
  letter: '✏️',
  syllables: '🚂',
  words: '🖼️',
  reading: '📖',
  meaning: '💡',
  review: '🎲',
};

interface PrimerLessonRunnerProps {
  lessonNumber: number;
  initialStepIndex?: number;
  state: LearnerState;
  onAttempt: (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    errorPattern?: ErrorPatternId;
    unlockedWord?: string;
  }) => void;
  onCompleteLesson: (lessonNumber: number) => void;
  onSelectLesson: (lessonNumber: number) => void;
  onOpenAdventure?: (lessonNumber: number) => void;
  onUpdateStep: (stepIndex: number) => void;
  onBackToCourse: () => void;
}

function stepLevel(stepId: PrimerLessonStep['id']): number {
  switch (stepId) {
    case 'sound':
      return 0;
    case 'letter':
      return 1;
    case 'syllables':
      return 2;
    case 'words':
      return 3;
    case 'reading':
      return 4;
    case 'meaning':
    case 'review':
      return 5;
  }
}

export const PrimerLessonRunner: React.FC<PrimerLessonRunnerProps> = ({
  lessonNumber,
  initialStepIndex = 0,
  state,
  onAttempt,
  onCompleteLesson,
  onSelectLesson,
  onOpenAdventure,
  onUpdateStep,
  onBackToCourse,
}) => {
  const pilot = useMemo(() => buildPilotLessonContent(lessonNumber), [lessonNumber]);
  const steps = pilot?.steps ?? [];
  const totalSteps = steps.length;
  const safeInitialStep = Math.min(
    Math.max(0, totalSteps - 1),
    Math.max(0, Number.isInteger(initialStepIndex) ? initialStepIndex : 0)
  );
  const intro = useMemo(() => getLetterIntro(lessonNumber), [lessonNumber]);

  const [stepIndex, setStepIndex] = useState(safeInitialStep);
  const [maxUnlockedStep, setMaxUnlockedStep] = useState(safeInitialStep);
  const [stepDone, setStepDone] = useState(false);
  const [roundIndex, setRoundIndex] = useState(0);
  const [roundResolved, setRoundResolved] = useState(false);
  const [wrongOptionId, setWrongOptionId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [introOpen, setIntroOpen] = useState(true);
  const [lessonFinished, setLessonFinished] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const roundTimerRef = useRef<number | null>(null);

  const soundEnabled = state.settings.soundEnabled;
  const announcePraise = useCallback(() => {
    if (!soundEnabled) return;
    speakRussian(nextPraisePhrase(), true, 0.92, 'sentence');
  }, [soundEnabled]);

  const clearRoundTimer = useCallback(() => {
    if (roundTimerRef.current !== null) {
      window.clearTimeout(roundTimerRef.current);
      roundTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearRoundTimer(), [clearRoundTimer]);

  if (!pilot) {
    return (
      <div className="hc-surface rounded-3xl border-2 border-[#D4B47A] bg-[#FFFDF8] p-6 text-center space-y-4">
        <p className="font-display text-xl font-black text-slate-900">
          Этот урок откроется позже
        </p>
        <button
          type="button"
          onClick={onBackToCourse}
          className="btn-toy inline-flex min-h-11 items-center gap-2 rounded-2xl bg-sky-500 px-5 py-2.5 font-display text-sm font-extrabold text-white border-b-4 border-sky-700 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          К урокам букваря
        </button>
      </div>
    );
  }

  const currentStep = steps[Math.min(stepIndex, Math.max(0, totalSteps - 1))] ?? steps[0];
  const rounds = currentStep?.rounds ?? [];
  const safeRoundIndex = Math.min(roundIndex, Math.max(0, rounds.length - 1));
  const currentRound = rounds[safeRoundIndex];
  const isLastStep = stepIndex >= totalSteps - 1;
  const level = currentStep ? stepLevel(currentStep.id) : 0;

  const resetStepLocalState = (nextStep: number, preserveUnlocked = true) => {
    clearRoundTimer();
    setStepIndex(nextStep);
    setRoundIndex(0);
    setRoundResolved(false);
    setWrongOptionId(null);
    setFeedback(null);
    setStepDone(preserveUnlocked && nextStep < maxUnlockedStep);
    onUpdateStep(nextStep);
    scrollPageToTop();
  };

  const markCurrentStepDone = () => {
    setStepDone(true);
    setMaxUnlockedStep((prev) =>
      Math.max(prev, Math.min(Math.max(0, totalSteps - 1), stepIndex + 1))
    );
  };

  const handleAdvance = () => {
    if (!canAdvancePrimerStep(stepDone)) return;
    clearRoundTimer();
    if (stepIndex < totalSteps - 1) {
      resetStepLocalState(stepIndex + 1);
    } else {
      setLessonFinished(true);
      setShowConfetti(true);
      onCompleteLesson(lessonNumber);
      playUiChime('celebrate');
      announcePraise();
      scrollPageToTop();
    }
  };

  const failRound = (itemId: string, label: string, wrongId?: string) => {
    if (roundResolved) return;
    setWrongOptionId(wrongId ?? null);
    setFeedback({ ok: false, text: 'Послушай ещё раз и попробуй снова.' });
    playUiChime('gentle');
    onAttempt({
      itemId,
      label,
      level,
      isCorrect: false,
      responseMs: 2200,
    });
  };

  const succeedRound = (
    successText: string,
    itemId: string,
    label: string,
    unlockedWord?: string
  ) => {
    if (roundResolved) return;
    setRoundResolved(true);
    setWrongOptionId(null);
    setFeedback({ ok: true, text: successText });
    playUiChime('success');
    announcePraise();
    onAttempt({
      itemId,
      label,
      level,
      isCorrect: true,
      responseMs: 1200,
      unlockedWord,
    });

    clearRoundTimer();
    const nextRound = safeRoundIndex + 1;
    const stepAtStart = stepIndex;
    const roundsAtStart = rounds.length;
    roundTimerRef.current = window.setTimeout(() => {
      roundTimerRef.current = null;
      setRoundResolved(false);
      setWrongOptionId(null);
      setFeedback(null);
      if (nextRound < roundsAtStart) {
        setRoundIndex(nextRound);
      } else {
        setStepDone(true);
        setMaxUnlockedStep((prev) =>
          Math.max(prev, Math.min(Math.max(0, totalSteps - 1), stepAtStart + 1))
        );
      }
    }, 850);
  };

  const openIntro = () => {
    stopActiveSpeech();
    setIntroOpen(true);
  };

  const closeIntro = () => {
    stopActiveSpeech();
    setIntroOpen(false);
    playUiChime('tap');
  };

  if (lessonFinished) {
    const nextPilotNumber = lessonNumber < PILOT_LESSON_COUNT ? lessonNumber + 1 : null;
    return (
      <>
        <ConfettiBurst active={showConfetti} onComplete={() => setShowConfetti(false)} />
        <div
          data-testid="primer-lesson-complete"
          className="primer-complete-card animate-card-pop max-w-2xl w-full mx-auto hc-surface rounded-3xl border-2 border-[#D4B47A] bg-gradient-to-b from-[#FFF8EB] via-[#FDFBF6] to-[#ECFDF5] p-6 sm:p-8 text-center space-y-5 shadow-[0_18px_48px_rgba(88,63,28,0.16)]"
        >
          <div className="flex items-center justify-center gap-4">
            <UmkaAvatar size="lg" stage={1} celebrateTick={lessonNumber} />
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-emerald-300 bg-emerald-100 text-emerald-700">
              <Sparkles className="h-8 w-8" />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
              Букварь · Урок {lessonNumber} пройден
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900">
              {pilot.spec.title}
            </h2>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {onOpenAdventure && (
              <button
                type="button"
                data-testid="primer-finish-open-adventure"
                onClick={() => onOpenAdventure(lessonNumber)}
                className="btn-toy inline-flex min-h-14 items-center justify-center gap-2.5 rounded-[1.75rem] border-4 border-b-8 border-emerald-700 bg-emerald-500 px-7 py-2.5 font-display text-lg font-black text-white hover:bg-emerald-600 active:translate-y-0.5 cursor-pointer"
              >
                <Play className="h-5 w-5 fill-current" />
                <span className="flex flex-col items-start leading-tight">
                  <span>Играть</span>
                  <span className="text-[11px] font-extrabold text-emerald-50/95">
                    Поляна {lessonNumber}
                  </span>
                </span>
              </button>
            )}
            {nextPilotNumber && (
              <button
                type="button"
                data-testid="primer-next-lesson-btn"
                onClick={() => {
                  setLessonFinished(false);
                  setShowConfetti(false);
                  setMaxUnlockedStep(0);
                  resetStepLocalState(0, false);
                  onSelectLesson(nextPilotNumber);
                }}
                className="btn-toy inline-flex min-h-11 items-center gap-2 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6] px-5 py-2.5 font-display text-sm font-extrabold text-slate-800 hover:border-sky-400 hover:bg-white cursor-pointer"
              >
                К уроку {nextPilotNumber}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onBackToCourse}
              className="btn-toy inline-flex min-h-11 items-center gap-2 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6] px-5 py-2.5 font-display text-sm font-extrabold text-slate-800 hover:bg-white cursor-pointer"
            >
              К списку уроков
            </button>
          </div>
        </div>
      </>
    );
  }

  const picturePrefix =
    currentRound?.kind === 'picture-choice'
      ? currentRound.variant === 'sound'
        ? 'primer-warmup-opt-'
        : currentRound.variant === 'comprehension'
          ? 'primer-comp-opt-'
          : 'primer-review-choice-'
      : '';

  const renderPictureOptions = (
    round: Extract<PrimerTaskRound, { kind: 'picture-choice' }>,
    prefix: string
  ) => {
    const solved = roundResolved || stepDone;
    return (
      <div
        className={`primer-option-grid primer-grid-${round.variant} grid grid-cols-3 gap-2 sm:gap-3`}
      >
        {round.options.map((opt) => {
          const isWrong = wrongOptionId === opt.id;
          const isCorrect = solved && opt.isCorrect;
          return (
            <div
              key={opt.id}
              className={`primer-option-card primer-option-${round.variant} ${
                isCorrect ? 'primer-option-correct' : ''
              } ${isWrong ? 'primer-option-wrong' : ''} flex flex-col rounded-2xl border-2 border-[#E6D3AF] bg-[#FDFBF6] p-2 gap-1.5 sm:p-3 sm:gap-2`}
            >
              <button
                type="button"
                data-testid={`${prefix}${opt.id}`}
                onClick={() => {
                  if (opt.isCorrect) {
                    succeedRound(`Верно! Это «${opt.label}».`, opt.id, opt.label);
                  } else {
                    failRound(opt.id, opt.label, opt.id);
                  }
                }}
                className="flex flex-col items-center gap-2 text-center cursor-pointer"
              >
                {opt.iconKey ? (
                  <StoryIllustration
                    illustrationKey={opt.iconKey}
                    alt={opt.label}
                    className="primer-option-visual w-full h-20 sm:h-28"
                  />
                ) : (
                  <div className="primer-option-visual flex h-20 w-full items-center justify-center rounded-xl bg-amber-50 text-4xl sm:h-28 sm:text-5xl">
                    {opt.emoji}
                  </div>
                )}
                {(solved || opt.showLabel) && (
                  <span className="font-display text-xs sm:text-base font-black text-slate-900">
                    {opt.label}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => speakRussian(opt.audioText, soundEnabled, 0.9, 'word')}
                aria-label={`Послушать слово ${opt.label}`}
                className="primer-option-listen inline-flex min-h-9 items-center justify-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-extrabold text-sky-700 hover:bg-sky-100 sm:min-h-10 sm:px-3 sm:text-xs cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" />
                Слушать
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  const renderRound = (round: PrimerTaskRound) => {
    switch (round.kind) {
      case 'picture-choice':
        return (
          <div className="primer-picture-round space-y-2.5">
            {round.targetBadge && (
              <div className="primer-sound-badge mx-auto flex w-fit items-center gap-1.5 rounded-full border-2 border-sky-200 bg-white/90 px-3 py-1 font-display text-lg font-black text-sky-800 shadow-xs">
                <Volume2 className="h-4 w-4" />
                <span>«{round.targetBadge}»</span>
              </div>
            )}
            {round.context && (
              <div className="primer-context-sentence mx-auto flex max-w-xl items-center justify-center gap-2 rounded-2xl border-2 border-violet-200 bg-white/85 px-3 py-1.5 text-center font-display text-base font-black text-violet-950 sm:text-xl">
                <span>{round.context}</span>
                <button
                  type="button"
                  onClick={() => speakRussian(round.context!, soundEnabled, 0.88, 'sentence')}
                  aria-label="Послушать предложение"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100 cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            )}
            {renderPictureOptions(round, picturePrefix)}
          </div>
        );

      case 'text-choice':
        return (
          <div className="primer-text-choice-round flex flex-wrap items-center justify-center gap-2.5 rounded-3xl border-2 border-[#E6D3AF] bg-[#FDFBF6]/90 p-3">
            {round.choices.map((choice) => {
              const isWrong = wrongOptionId === `choice-${choice}`;
              const isCorrect =
                (roundResolved || stepDone) && choice === round.correctChoice;
              return (
                <button
                  key={choice}
                  type="button"
                  data-testid={`primer-review-choice-${choice}`}
                  onClick={() => {
                    if (choice === round.correctChoice) {
                      succeedRound(`Верно! Это «${choice}».`, `choice-${choice}`, choice);
                    } else {
                      failRound(`choice-${choice}`, choice, `choice-${choice}`);
                    }
                  }}
                  className={`btn-toy min-h-12 rounded-2xl border-2 border-b-4 bg-white px-5 py-2 font-display text-xl font-black text-slate-900 hover:border-sky-400 cursor-pointer ${
                    isCorrect
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                      : isWrong
                        ? 'primer-option-wrong border-amber-400 bg-amber-50'
                        : 'border-[#DFC99B]'
                  }`}
                >
                  {choice}
                </button>
              );
            })}
          </div>
        );

      case 'letter-find':
        return (
          <div className="primer-letter-find-round space-y-2">
            <div className="primer-letter-target-preview mx-auto flex w-fit items-center gap-2 rounded-2xl border-2 border-rose-200 bg-white/90 px-3 py-1 shadow-xs">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                Найди букву
              </span>
              <span className="font-display text-xl font-black leading-none text-rose-700">
                {round.correctChoice}
              </span>
            </div>
          <div className="primer-letter-grid grid grid-cols-3 gap-2.5 sm:gap-3.5">
            {round.choices.map((choice, index) => {
              const isWrong = wrongOptionId === `letter-${choice}`;
              const isCorrect =
                (roundResolved || stepDone) && choice === round.correctChoice;
              return (
                <button
                  key={choice}
                  type="button"
                  data-testid={`primer-letter-choice-${choice}`}
                  onClick={() => {
                    if (choice === round.correctChoice) {
                      succeedRound(`Верно! Это буква ${choice}.`, `letter-${choice}`, choice);
                    } else {
                      failRound(`letter-${choice}`, choice, `letter-${choice}`);
                    }
                  }}
                  className={`primer-letter-tile btn-toy relative flex min-h-[4.5rem] items-center justify-center rounded-[1.5rem] border-4 border-b-8 bg-white font-display text-4xl font-black text-slate-900 shadow-sm hover:-translate-y-0.5 cursor-pointer sm:min-h-[5.5rem] sm:text-5xl ${
                    isCorrect
                      ? 'primer-letter-tile--correct border-emerald-500 bg-emerald-50 text-emerald-800'
                      : isWrong
                        ? 'primer-option-wrong border-amber-400 bg-amber-50'
                        : index === 0
                          ? 'border-rose-200 text-rose-700'
                          : index === 1
                            ? 'border-sky-200 text-sky-700'
                            : 'border-amber-200 text-amber-700'
                  }`}
                >
                  {choice}
                </button>
              );
            })}
          </div>
          </div>
        );

      case 'letter-trace':
        return (
          <div className="primer-letter-layout grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            <div className="primer-trace-info rounded-3xl border-2 border-rose-200 bg-rose-50/55 p-3 space-y-2.5 text-center">
              <div className="flex items-center justify-center gap-4">
                <span className="inline-flex h-24 w-24 items-center justify-center rounded-3xl border-4 border-rose-300 bg-white font-display text-6xl font-black text-rose-600 shadow-sm">
                  {round.phoneme.letter}
                </span>
                <div className="text-left space-y-1">
                  <div className="text-xs font-bold uppercase text-slate-500">
                    Пример слова
                  </div>
                  <div className="font-display text-xl font-black text-slate-900">
                    {round.focusWord.emoji} {round.focusWord.label}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakRussian(round.phoneme.soundCue, soundEnabled, 0.85, 'phoneme')
                    }
                    data-testid="primer-play-sound-btn"
                    className="btn-toy inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-extrabold text-white border-b-2 border-sky-700 hover:bg-sky-600 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                    Послушать звук
                  </button>
                </div>
              </div>
              <p className="rounded-xl bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                Обведи букву пальцем по точкам, как на образце.
              </p>
            </div>
            <div className="primer-trace-canvas">
              <LetterTraceCanvas
                key={`trace-${round.id}`}
                unit={round.phoneme}
                soundEnabled={soundEnabled}
                onTraced={() =>
                  succeedRound(
                    `Буква ${round.phoneme.letter} обведена!`,
                    round.phoneme.id,
                    round.phoneme.letter
                  )
                }
              />
            </div>
          </div>
        );

      case 'syllable':
        if (round.variant === 'read') {
          return (
            <div className="primer-syllable-read-stage rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-indigo-50/80 via-white to-[#FDFBF6] p-3 text-center space-y-3 shadow-xs">
              <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                <span aria-hidden>📖</span>
                Прочитай слоги
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {round.cards.map((card) => (
                  <button
                    key={card.label}
                    type="button"
                    data-testid={`primer-syllable-read-card-${card.label}`}
                    onClick={() =>
                      speakRussian(card.spokenText, soundEnabled, 0.85, 'syllable')
                    }
                    aria-label={`Послушать слог ${card.label}`}
                    className="primer-syllable-card btn-toy flex flex-col items-center rounded-2xl border-2 border-b-4 border-indigo-200 bg-white px-4 py-2 hover:border-indigo-400 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 font-display text-3xl font-black text-indigo-900">
                      {card.label}
                      <Volume2 className="h-4 w-4 text-indigo-500" />
                    </span>
                    {card.mergeCue && (
                      <span className="mt-0.5 text-[11px] font-bold text-indigo-700">
                        {card.mergeCue}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-center pt-0.5">
                <button
                  type="button"
                  data-testid="primer-syllable-read-done-btn"
                  onClick={() =>
                    succeedRound(
                      'Здорово! Слоги прочитаны.',
                      `syl-read-${round.id}`,
                      round.cards.map((card) => card.label).join(' ')
                    )
                  }
                  className="btn-toy inline-flex min-h-11 items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 font-display text-sm font-extrabold text-white border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Прочитал!
                </button>
              </div>
            </div>
          );
        }
        return (
          <div className="primer-syllable-stage space-y-3">
            {round.parts ? (
              <div className="primer-syllable-merge flex flex-wrap items-center justify-center gap-2.5 rounded-3xl border-2 border-indigo-200 bg-indigo-50/60 p-2.5">
                <button
                  type="button"
                  data-testid="primer-merge-part-0"
                  onClick={() =>
                    speakRussian(round.parts![0], soundEnabled, 0.85, 'phoneme')
                  }
                  aria-label={`Послушать звук ${round.parts[0]}`}
                  className="primer-merge-tile btn-toy relative inline-flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-b-4 border-rose-200 bg-white font-display text-4xl font-black text-rose-700 shadow-sm hover:border-rose-400 cursor-pointer"
                >
                  {round.parts[0]}
                  <Volume2 className="absolute bottom-1 right-1 h-3.5 w-3.5 text-rose-400" />
                </button>
                <span className="primer-merge-plus font-display text-3xl font-black text-indigo-400" aria-hidden>
                  +
                </span>
                <button
                  type="button"
                  data-testid="primer-merge-part-1"
                  onClick={() =>
                    speakRussian(round.parts![1], soundEnabled, 0.85, 'phoneme')
                  }
                  aria-label={`Послушать звук ${round.parts[1]}`}
                  className="primer-merge-tile btn-toy relative inline-flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-b-4 border-sky-200 bg-white font-display text-4xl font-black text-sky-700 shadow-sm hover:border-sky-400 cursor-pointer"
                >
                  {round.parts[1]}
                  <Volume2 className="absolute bottom-1 right-1 h-3.5 w-3.5 text-sky-400" />
                </button>
                <span className="primer-merge-arrow font-display text-3xl font-black text-indigo-400" aria-hidden>
                  →
                </span>
                <span
                  className="primer-merge-unknown inline-flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-dashed border-indigo-300 bg-white/70 font-display text-4xl font-black text-indigo-300"
                  aria-hidden
                >
                  ?
                </span>
              </div>
            ) : (
              <div className="primer-syllable-rail flex flex-wrap items-center justify-center gap-2.5 rounded-3xl border-2 border-indigo-200 bg-indigo-50/60 p-2.5">
                <span className="text-2xl" aria-hidden>
                  🚂
                </span>
                {round.cards.map((card, cardIndex) => (
                  <React.Fragment key={`${card.label}-${cardIndex}`}>
                    {cardIndex > 0 && (
                      <span className="font-display text-xl font-black text-indigo-300" aria-hidden>
                        ·
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        speakRussian(card.spokenText, soundEnabled, 0.85, 'syllable')
                      }
                      className="primer-syllable-card btn-toy flex flex-col items-center rounded-2xl border-2 border-b-4 border-indigo-200 bg-white px-4 py-2 hover:border-indigo-400 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5 font-display text-3xl font-black text-indigo-900">
                        {card.label}
                        <Volume2 className="h-4 w-4 text-indigo-500" />
                      </span>
                      {card.mergeCue && (
                        <span className="mt-0.5 text-[11px] font-bold text-indigo-700">
                          {card.mergeCue}
                        </span>
                      )}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            )}

            <div className="primer-syllable-quiz rounded-2xl border-2 border-[#E6D3AF] bg-[#FDFBF6] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-base font-extrabold text-slate-900 sm:text-lg">
                  {round.question}
                </p>
                {round.questionAudio && (
                  <button
                    type="button"
                    onClick={() =>
                      speakRussian(round.questionAudio!, soundEnabled, 0.88, 'sentence')
                    }
                    aria-label="Послушать вопрос"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap justify-center gap-2.5">
                {round.choices.map((choice) => {
                  const isWrong = wrongOptionId === `syl-${choice}`;
                  const isCorrect =
                    (roundResolved || stepDone) && choice === round.correctChoice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      data-testid={`primer-syl-choice-${choice}`}
                      onClick={() => {
                        if (choice === round.correctChoice) {
                          succeedRound(`Верно! Это «${choice}».`, `syl-${choice}`, choice);
                        } else {
                          failRound(`syl-${choice}`, choice, `syl-${choice}`);
                        }
                      }}
                      className={`btn-toy min-h-12 rounded-2xl border-2 border-b-4 px-5 py-2 font-display text-xl font-black cursor-pointer ${
                        isCorrect
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                          : isWrong
                            ? 'primer-option-wrong border-amber-400 bg-amber-50 text-slate-900'
                            : 'border-[#DFC99B] bg-white text-slate-900 hover:border-indigo-400'
                      }`}
                    >
                      {choice}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );

      case 'word-picture':
        return (
          <div className="primer-word-stage space-y-2.5">
            <div className="primer-word-ribbon mx-auto flex w-fit max-w-full items-center justify-center gap-3 rounded-2xl border-2 border-b-4 border-emerald-300 bg-gradient-to-r from-emerald-50 via-white to-sky-50 px-4 py-2 shadow-xs">
              <span className="primer-word-ribbon-word font-display text-2xl font-black tracking-wide text-emerald-900 sm:text-3xl">
                {round.word}
              </span>
              <button
                type="button"
                data-testid="primer-word-ribbon-listen"
                onClick={() =>
                  speakRussian(round.word.toLowerCase(), soundEnabled, 0.88, 'word')
                }
                aria-label={`Послушать слово ${round.word}`}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            {renderPictureOptions(
              {
                kind: 'picture-choice',
                id: round.id,
                variant: 'review',
                promptId: round.promptId,
                promptText: round.promptText,
                accent: round.accent,
                options: round.options,
              },
              'primer-word-opt-'
            )}
          </div>
        );

      case 'sentence-read':
        return (
          <div className="primer-sentence-book rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-[#FFFBEB] via-[#FFFDF8] to-[#FEF9E7] p-4 text-center space-y-3 shadow-xs">
            <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-700">
              <span aria-hidden>📖</span>
              Прочитай сам
            </div>
            <div className="primer-sentence-text font-display text-2xl font-black leading-snug tracking-wide text-slate-900 sm:text-4xl">
              {round.text}
            </div>
            {round.hint && (
              <p className="text-xs font-semibold text-slate-600 sm:text-sm">{round.hint}</p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  speakRussian(round.text, soundEnabled, 0.88, 'sentence')
                }
                className="btn-toy inline-flex min-h-11 items-center gap-2 rounded-2xl border-2 border-b-4 border-sky-200 bg-sky-50 px-4 py-2 text-sm font-extrabold text-sky-800 hover:bg-sky-100 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                Послушать образец
              </button>
              <button
                type="button"
                data-testid="primer-read-aloud-done-btn"
                onClick={() =>
                  succeedRound('Здорово прочитано вслух!', `primer_l${lessonNumber}_read`, round.text)
                }
                className="btn-toy inline-flex min-h-11 items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 font-display text-sm font-extrabold text-white border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Прочитано вслух!
              </button>
            </div>
          </div>
        );
    }
  };

  const roundIsSolved = roundResolved || stepDone;
  const isLetterPracticeRound =
    currentStep?.id === 'letter' &&
    (currentRound?.kind === 'letter-find' || currentRound?.kind === 'letter-trace');
  const sameKindRounds = currentRound
    ? rounds.filter((round) => round.kind === currentRound.kind)
    : [];
  const sameKindBefore = currentRound
    ? rounds.slice(0, safeRoundIndex).filter((round) => round.kind === currentRound.kind).length
    : 0;
  const syllableMergeRounds = rounds.filter(
    (round) => round.kind === 'syllable' && round.variant === 'merge'
  );
  const syllableMergeBefore = rounds
    .slice(0, safeRoundIndex)
    .filter((round) => round.kind === 'syllable' && round.variant === 'merge').length;
  const progressCounter =
    isLetterPracticeRound && currentRound
      ? `${currentRound.kind === 'letter-find' ? 'Поиск' : 'Обводка'} ${
          sameKindBefore + 1
        } из ${sameKindRounds.length}`
      : currentStep?.id === 'syllables' && currentRound?.kind === 'syllable'
        ? currentRound.variant === 'read'
          ? 'Чтение слогов'
          : `Слияние ${syllableMergeBefore + 1} из ${syllableMergeRounds.length}`
        : `${safeRoundIndex + 1} из ${rounds.length}`;

  return (
    <div
      className="primer-runner min-h-[100dvh] w-full max-w-2xl mx-auto px-3 py-3 flex flex-col gap-3"
      data-testid="primer-lesson-runner"
    >
      <div className="primer-runner-header flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopActiveSpeech();
            onBackToCourse();
          }}
          aria-label="К урокам"
          title="К урокам"
          className="btn-toy inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6]/95 text-slate-800 hover:border-sky-400 cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-2xl border border-[#DFC99B] bg-[#FDFBF6]/95 px-3.5 py-1.5 shadow-2xs">
            <span className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
              Урок {lessonNumber}
            </span>
            {pilot.spec.targetLetter && (
              <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-xl border border-rose-300 bg-rose-50 px-2 font-display text-base font-black text-rose-700">
                {pilot.spec.targetLetter}
              </span>
            )}
          </div>
          <button
            type="button"
            data-testid="primer-open-intro-btn"
            onClick={openIntro}
            aria-label="Объяснение Умки"
            title="Объяснение Умки"
            className="btn-toy inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-400 cursor-pointer"
          >
            <BookOpen className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div
        className="primer-runner-steps flex items-center justify-center gap-1.5 rounded-2xl border border-[#E6D3AF] bg-[#FFFDF8]/95 p-2"
        aria-label="Шаги урока"
      >
        {steps.map((step, idx) => {
          const isActive = idx === stepIndex;
          const isCompleted = idx < maxUnlockedStep && !isActive;
          const unlocked = canSelectPrimerStepTab(idx, maxUnlockedStep);
          return (
            <button
              key={step.id}
              type="button"
              disabled={!unlocked}
              onClick={() => {
                if (unlocked) resetStepLocalState(idx);
              }}
              data-testid={`primer-step-tab-${idx}`}
              aria-label={`Шаг ${idx + 1}: ${step.label}`}
              className={`inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-xl px-2 text-sm font-black transition-colors ${
                isActive
                  ? 'bg-sky-500 text-white shadow-xs cursor-pointer'
                  : isCompleted
                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 cursor-pointer'
                    : unlocked
                      ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer'
                      : 'bg-slate-100/70 text-slate-400 opacity-65 cursor-not-allowed'
              }`}
            >
              {!unlocked ? (
                <Lock className="h-3.5 w-3.5 shrink-0" />
              ) : isCompleted ? (
                <span aria-hidden>✓</span>
              ) : (
                <span>{idx + 1}</span>
              )}
              <span className="hidden lg:inline">{step.label}</span>
            </button>
          );
        })}
      </div>

      <section
        className={`primer-runner-card primer-accent-${currentStep.accent} hc-surface rounded-3xl border-2 border-[#D4B47A] bg-[#FFFDF8]/98 p-3 sm:p-5 shadow-[0_18px_48px_rgba(88,63,28,0.14)]`}
      >
        <div className="primer-runner-scroll">
          {currentStep && currentRound && (
            <div className="primer-step-view" data-testid={currentStep.testId}>
              <div
                className="primer-round-progress flex items-center justify-center gap-2 py-0.5"
                data-testid="primer-round-progress"
                aria-label={`Задание ${safeRoundIndex + 1} из ${rounds.length}: ${progressCounter}`}
              >
                <span className="text-xl" aria-hidden>
                  {STEP_EMOJI[currentStep.id]}
                </span>
                <span className="font-display text-xs font-black uppercase tracking-wide text-slate-600 sm:text-sm">
                  {currentStep.label}
                </span>
                <span className="flex items-center gap-1" aria-hidden>
                  {rounds.map((round, idx) => {
                    const done = idx < safeRoundIndex || (idx === safeRoundIndex && roundIsSolved);
                    const current = idx === safeRoundIndex;
                    return (
                      <span
                        key={round.id}
                        className={`primer-round-dot ${
                          done ? 'is-done' : current ? 'is-current' : ''
                        }`}
                      />
                    );
                  })}
                </span>
                <span
                  key={currentRound.id}
                  className="primer-progress-counter text-[11px] font-extrabold text-slate-500 sm:text-xs"
                >
                  {progressCounter}
                </span>
              </div>

              <PrimerInstruction
                promptId={currentRound.promptId}
                autoPlayKey={
                  !introOpen && state.settings.autoPlayLessonIntro
                    ? `${lessonNumber}:${stepIndex}:${safeRoundIndex}:${currentRound.id}`
                    : undefined
                }
                spokenText={currentRound.spokenText}
                displayText={currentRound.promptText}
                soundEnabled={soundEnabled}
              />

              <div
                key={currentRound.id}
                className={`primer-round-stage primer-round-stage--${currentRound.kind} ${
                  safeRoundIndex % 2 === 1 ? 'primer-round-alt' : ''
                }`}
              >
                {renderRound(currentRound)}
              </div>

              {feedback && (
                <div
                  role="status"
                  className={`primer-feedback rounded-2xl border px-4 py-2 text-sm font-bold ${
                    feedback.ok
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-amber-300 bg-amber-50 text-amber-950'
                  }`}
                >
                  {feedback.text}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="primer-step-nav flex items-center gap-2.5 pt-2 border-t border-[#EFE2C6]">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => resetStepLocalState(Math.max(0, stepIndex - 1))}
            aria-label="Назад"
            title="Назад"
            className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-[#DFC99B] bg-[#FDFBF6] text-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            data-testid="primer-next-step-btn"
            disabled={!canAdvancePrimerStep(stepDone)}
            onClick={handleAdvance}
            className={`btn-toy inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-3 font-display text-lg font-black text-white border-b-4 ${
              canAdvancePrimerStep(stepDone)
                ? 'bg-emerald-600 border-emerald-800 hover:bg-emerald-700 cursor-pointer'
                : 'bg-slate-300 border-slate-400 text-slate-500 cursor-not-allowed'
            }`}
          >
            {!isLastStep ? 'Дальше' : 'Готово'}
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </section>

      {introOpen && (
        <PrimerLessonIntro intro={intro} soundEnabled={soundEnabled} onStart={closeIntro} />
      )}
    </div>
  );
};
