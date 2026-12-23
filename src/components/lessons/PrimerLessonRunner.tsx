import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  buildPilotLessonContent,
  canAdvancePrimerStep,
  canSelectPrimerStepTab,
  getPrimerStageMeta,
  isLetterStepComplete,
  PILOT_LESSON_COUNT,
} from '../../engine/primerCourse';
import { ErrorPatternId, LearnerState } from '../../engine/mastery';
import { scrollPageToTop } from '../../utils/scroll';
import { playUiChime, speakRussian } from '../../utils/speech';
import { nextPraisePhrase } from '../../utils/praise';
import { ConfettiBurst } from '../ConfettiBurst';
import { PrimerInstruction } from '../PrimerInstruction';
import { StoryIllustration } from '../StoryIllustration';
import { UmkaAvatar } from '../UmkaAvatar';
import { LetterTraceCanvas } from './LetterTraceCanvas';

const STEP_LABELS = [
  'Разминка',
  'Буква и звук',
  'Слоги',
  'Слова',
  'Чтение',
  'Смысл',
  'Повторение',
] as const;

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
  const safeInitialStep = Math.min(
    STEP_LABELS.length - 1,
    Math.max(0, Number.isInteger(initialStepIndex) ? initialStepIndex : 0)
  );
  const [stepIndex, setStepIndex] = useState(safeInitialStep);
  const [maxUnlockedStep, setMaxUnlockedStep] = useState(safeInitialStep);
  const [stepDone, setStepDone] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [tracedLetter, setTracedLetter] = useState(false);
  const [foundLetterQuiz, setFoundLetterQuiz] = useState(false);
  const [lessonFinished, setLessonFinished] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  const soundEnabled = state.settings.soundEnabled;
  const announcePraise = () => {
    if (!soundEnabled) return;
    speakRussian(nextPraisePhrase(), true, 0.92, 'sentence');
  };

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

  const stageMeta = getPrimerStageMeta(pilot.spec.stageId);
  const prepSoundCue = pilot.letterStep.soundCue ?? 'ммм';

  const resetStepLocalState = (nextStep: number, preserveUnlocked = true) => {
    setStepIndex(nextStep);
    setStepDone(preserveUnlocked && nextStep < maxUnlockedStep);
    setFeedback(null);
    setTracedLetter(false);
    setFoundLetterQuiz(false);
    onUpdateStep(nextStep);
    scrollPageToTop();
  };

  const markCurrentStepDone = () => {
    setStepDone(true);
    setMaxUnlockedStep((prev) => Math.max(prev, Math.min(STEP_LABELS.length - 1, stepIndex + 1)));
  };

  const handleAdvance = () => {
    if (!canAdvancePrimerStep(stepDone)) return;
    if (stepIndex < STEP_LABELS.length - 1) {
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

  const handleChoiceCheck = (
    isCorrect: boolean,
    itemId: string,
    label: string,
    level: number,
    successText: string,
    retryText: string,
    unlockedWord?: string,
    options?: { markStepDone?: boolean }
  ) => {
    if (isCorrect) {
      setFeedback({ ok: true, text: successText });
      playUiChime('success');
      announcePraise();
      if (options?.markStepDone !== false) markCurrentStepDone();
      onAttempt({
        itemId,
        label,
        level,
        isCorrect: true,
        responseMs: 1200,
        unlockedWord,
      });
    } else {
      setFeedback({ ok: false, text: retryText });
      playUiChime('gentle');
      onAttempt({
        itemId,
        label,
        level,
        isCorrect: false,
        responseMs: 2200,
      });
    }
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
                className="btn-toy inline-flex min-h-11 items-center gap-2 rounded-2xl bg-sky-500 px-5 py-2.5 font-display text-sm font-extrabold text-white border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
              >
                Перейти к уроку {nextPilotNumber}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            {onOpenAdventure && (
              <button
                type="button"
                data-testid="primer-finish-open-adventure"
                onClick={() => onOpenAdventure(lessonNumber)}
                className="btn-toy inline-flex min-h-11 items-center gap-2 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-2.5 font-display text-sm font-extrabold text-white hover:bg-emerald-600 cursor-pointer"
              >
                Играть поляну {lessonNumber} в Приключении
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

  return (
    <div
      className="primer-runner min-h-[100dvh] w-full max-w-2xl mx-auto px-3 py-3 flex flex-col gap-3"
      data-testid="primer-lesson-runner"
    >
      {/* Top lesson navigation header */}
      <div className="primer-runner-header flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToCourse}
          aria-label="К урокам"
          title="К урокам"
          className="btn-toy inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6]/95 text-slate-800 hover:border-sky-400 cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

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
      </div>

      {/* 7-step daily progress pills */}
      <div
        className="primer-runner-steps flex items-center justify-center gap-1.5 rounded-2xl border border-[#E6D3AF] bg-[#FFFDF8]/95 p-2"
        aria-label="Шаги урока"
      >
        {STEP_LABELS.map((label, idx) => {
          const isActive = idx === stepIndex;
          const isCompleted = idx < maxUnlockedStep && !isActive;
          const unlocked = canSelectPrimerStepTab(idx, maxUnlockedStep);
          return (
            <button
              key={label}
              type="button"
              disabled={!unlocked}
              onClick={() => {
                if (unlocked) resetStepLocalState(idx);
              }}
              data-testid={`primer-step-tab-${idx}`}
              aria-label={`Шаг ${idx + 1}: ${label}`}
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
              {!unlocked ? <Lock className="h-3.5 w-3.5 shrink-0" /> : <span>{idx + 1}</span>}
              <span className="hidden lg:inline">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Active step card */}
      <section className="primer-runner-card hc-surface rounded-3xl border-2 border-[#D4B47A] bg-[#FFFDF8]/98 p-3 sm:p-5 shadow-[0_18px_48px_rgba(88,63,28,0.14)]">
        <div className="primer-runner-scroll">
        {/* STEP 0: Warmup */}
        {stepIndex === 0 && (
          <div data-testid="primer-step-warmup">
            <PrimerInstruction
              promptId={pilot.warmup.promptId}
              autoPlayKey={state.settings.autoPlayLessonIntro ? `${lessonNumber}:${stepIndex}` : undefined}
              spokenText={pilot.warmup.questionText}
              displayText={pilot.warmup.questionText}
              soundEnabled={soundEnabled}
            />
            <div className="primer-option-grid grid grid-cols-3 gap-2 sm:gap-3">
              {pilot.warmup.options.map((opt) => (
                <div
                  key={opt.id}
                  className="primer-option-card flex flex-col rounded-2xl border-2 border-[#E6D3AF] bg-[#FDFBF6] p-2 gap-1.5 sm:p-3 sm:gap-2"
                >
                  <button
                    type="button"
                    data-testid={`primer-warmup-opt-${opt.id}`}
                    onClick={() =>
                      handleChoiceCheck(
                        opt.isCorrect,
                        `primer_l${lessonNumber}_warmup`,
                        opt.label,
                        0,
                        `Верно! Слово «${opt.label}» подходит.`,
                        'Послушай слова ещё раз и выбери другое.'
                      )
                    }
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
                    {(stepDone || opt.showLabel) && (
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
              ))}
            </div>
          </div>
        )}

        {/* STEP 1: Letter + Trace + Find */}
        {stepIndex === 1 && (
          <div data-testid="primer-step-letter">
            <PrimerInstruction
              promptId={pilot.letterStep.promptId}
              autoPlayKey={state.settings.autoPlayLessonIntro ? `${lessonNumber}:${stepIndex}` : undefined}
              spokenText={pilot.letterStep.instructionText}
              displayText={pilot.letterStep.instructionText}
              soundEnabled={soundEnabled}
            />

            {pilot.targetPhoneme ? (
              <div className="primer-letter-layout grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="rounded-3xl border-2 border-[#E6D3AF] bg-[#FDFBF6] p-4 space-y-3 text-center">
                  <div className="flex items-center justify-center gap-4">
                    <span
                      className={`inline-flex h-24 w-24 items-center justify-center rounded-3xl border-4 font-display text-6xl font-black shadow-sm ${
                        pilot.targetPhoneme.category === 'vowel'
                          ? 'border-rose-300 bg-rose-50 text-rose-600'
                          : 'border-sky-300 bg-sky-50 text-sky-700'
                      }`}
                    >
                      {pilot.targetPhoneme.letter}
                    </span>
                    <div className="text-left space-y-1">
                      <div className="text-xs font-bold uppercase text-slate-500">
                        Пример слова
                      </div>
                      <div className="font-display text-xl font-black text-slate-900">
                        {pilot.letterStep.soundFocusWord.emoji} {pilot.letterStep.soundFocusWord.label}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          speakRussian(
                            pilot.targetPhoneme!.soundCue,
                            soundEnabled,
                            0.85,
                            'phoneme'
                          )
                        }
                        data-testid="primer-play-sound-btn"
                        className="btn-toy inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-extrabold text-white border-b-2 border-sky-700 hover:bg-sky-600 cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" />
                        Послушать звук
                      </button>
                    </div>
                  </div>
                  <p className="primer-parent-tip rounded-xl bg-amber-50/90 px-3 py-2 text-xs font-semibold text-amber-950 text-left">
                    Подсказка родителю: {pilot.targetPhoneme.parentTip}
                  </p>

                  <div className="pt-2 space-y-2 text-left">
                    <div className="text-xs font-extrabold uppercase text-slate-600">
                      Найди букву {pilot.targetPhoneme.letter}:
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {pilot.letterStep.letterChoices.map((choice) => (
                        <button
                          key={choice}
                          type="button"
                          data-testid={`primer-letter-choice-${choice}`}
                          onClick={() => {
                            const ok = choice === pilot.letterStep.correctChoice;
                            if (ok) {
                              setFoundLetterQuiz(true);
                            }
                            if (
                              ok &&
                              isLetterStepComplete({
                                hasTargetLetter: true,
                                traced: tracedLetter,
                                found: true,
                              })
                            ) {
                              markCurrentStepDone();
                            }
                            handleChoiceCheck(
                              ok,
                              pilot.targetPhoneme!.id,
                              pilot.targetPhoneme!.letter,
                              1,
                              ok && !tracedLetter
                                ? `Буква ${choice} найдена! Теперь обведи её.`
                                : `Отлично! Это буква ${choice}.`,
                              'Посмотри на букву слева и попробуй ещё раз.',
                              undefined,
                              { markStepDone: false }
                            );
                          }}
                          className="btn-toy min-h-14 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-white font-display text-2xl font-black text-slate-900 hover:border-sky-400 cursor-pointer"
                        >
                          {choice}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <LetterTraceCanvas
                  unit={pilot.targetPhoneme}
                  soundEnabled={soundEnabled}
                  onTraced={() => {
                    setTracedLetter(true);
                    if (
                      isLetterStepComplete({
                        hasTargetLetter: true,
                        traced: true,
                        found: foundLetterQuiz,
                      })
                    ) {
                      markCurrentStepDone();
                    }
                    setFeedback({
                      ok: true,
                      text: foundLetterQuiz
                        ? `Молодец! Буква ${pilot.targetPhoneme!.letter} обведена.`
                        : `Буква ${pilot.targetPhoneme!.letter} обведена! Теперь найди её среди других.`,
                    });
                    playUiChime('success');
                    announcePraise();
                    onAttempt({
                      itemId: pilot.targetPhoneme!.id,
                      label: pilot.targetPhoneme!.letter,
                      level: 1,
                      isCorrect: true,
                      responseMs: 1500,
                    });
                  }}
                />
              </div>
            ) : pilot.letterStep.letterChoiceMedia ? (
              <div className="primer-option-grid grid grid-cols-3 gap-2 sm:gap-3">
                {pilot.letterStep.letterChoiceMedia.map((opt) => (
                  <div
                    key={opt.id}
                    className="primer-option-card flex flex-col rounded-2xl border-2 border-[#E6D3AF] bg-[#FDFBF6] p-2 gap-1.5 sm:p-3 sm:gap-2"
                  >
                    <button
                      type="button"
                      data-testid={`primer-letter-media-opt-${opt.id}`}
                      onClick={() => {
                        if (opt.isCorrect) setFoundLetterQuiz(true);
                        handleChoiceCheck(
                          opt.isCorrect,
                          'primer_l1_sound_find',
                          opt.label,
                          0,
                          `Молодец! Слово «${opt.label}» начинается со звука «${prepSoundCue}».`,
                          `Послушай первый звук и выбери слово на «${prepSoundCue}».`
                        );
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
                      {(stepDone || opt.showLabel) && (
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
                ))}
              </div>
            ) : (
              <div className="primer-option-grid grid grid-cols-3 gap-2 sm:gap-3">
                {pilot.letterStep.letterChoices.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    data-testid={`primer-letter-choice-${choice}`}
                    onClick={() => {
                      const ok = choice === pilot.letterStep.correctChoice;
                      if (ok) setFoundLetterQuiz(true);
                      handleChoiceCheck(
                        ok,
                        'primer_l1_sound_find',
                        choice,
                        0,
                        `Молодец! Слово «${choice}» начинается со звука «${prepSoundCue}».`,
                        `Послушай первый звук и выбери слово на «${prepSoundCue}».`
                      );
                    }}
                    className="btn-toy min-h-14 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6] p-4 font-display text-xl font-black text-slate-900 hover:border-sky-400 cursor-pointer"
                  >
                    {choice}
                  </button>
                ))}
              </div>
            )}

            {(tracedLetter || foundLetterQuiz) && (
              <div className="flex flex-wrap gap-2 text-xs font-extrabold text-emerald-700">
                {tracedLetter && <span>✓ Буква обведена</span>}
                {foundLetterQuiz && <span>✓ Задание выполнено</span>}
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Syllables / Merge */}
        {stepIndex === 2 && (
          <div data-testid="primer-step-syllables">
            <PrimerInstruction
              promptId={pilot.syllableStep.promptId}
              autoPlayKey={state.settings.autoPlayLessonIntro ? `${lessonNumber}:${stepIndex}` : undefined}
              spokenText={`${pilot.syllableStep.title}. ${pilot.syllableStep.quizPrompt}`}
              displayText={pilot.syllableStep.title}
              soundEnabled={soundEnabled}
            />
            <div className="flex flex-wrap gap-3">
              {pilot.syllableStep.cards.map((card) => (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => speakRussian(card.spokenText, soundEnabled, 0.85, 'syllable')}
                  className="btn-toy flex flex-col items-center rounded-2xl border-2 border-b-4 border-indigo-200 bg-indigo-50/70 px-5 py-3 hover:border-indigo-400 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 font-display text-3xl font-black text-indigo-900">
                    {card.label}
                    <Volume2 className="h-4 w-4 text-indigo-500" />
                  </span>
                  {card.mergeCue && (
                    <span className="mt-1 text-xs font-semibold text-indigo-700">
                      {card.mergeCue}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-[#E6D3AF] bg-[#FDFBF6] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-base font-extrabold text-slate-900">
                  {pilot.syllableStep.quizPrompt}
                </p>
                <button
                  type="button"
                  onClick={() => speakRussian(pilot.syllableStep.quizPrompt, soundEnabled, 0.88, 'sentence')}
                  aria-label="Послушать вопрос"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {pilot.syllableStep.quizChoices.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    data-testid={`primer-syl-choice-${choice}`}
                    onClick={() =>
                      handleChoiceCheck(
                        choice === pilot.syllableStep.correctChoice,
                        `primer_l${lessonNumber}_syl`,
                        choice,
                        2,
                        `Верно! Это «${choice}».`,
                        'Нажми на карточки выше, послушай и попробуй ещё раз.'
                      )
                    }
                    className="btn-toy min-h-11 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-white px-5 py-2 font-display text-xl font-black text-slate-900 hover:border-sky-400 cursor-pointer"
                  >
                    {choice}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Words */}
        {stepIndex === 3 && (
          <div data-testid="primer-step-words">
            <PrimerInstruction
              promptId={pilot.wordStep.promptId}
              autoPlayKey={state.settings.autoPlayLessonIntro ? `${lessonNumber}:${stepIndex}` : undefined}
              spokenText={pilot.wordStep.title}
              displayText={pilot.wordStep.title}
              soundEnabled={soundEnabled}
            />
            {pilot.wordStep.displayWords.length > 0 && (
              <div className="flex flex-wrap gap-2.5">
                {pilot.wordStep.displayWords.map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => speakRussian(word.toLowerCase(), soundEnabled, 0.9, 'word')}
                    className="btn-toy inline-flex min-h-12 items-center gap-2 rounded-2xl border-2 border-b-4 border-emerald-300 bg-emerald-50 px-4 py-2 font-display text-2xl font-black text-emerald-900 hover:bg-emerald-100 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                    {word}
                  </button>
                ))}
              </div>
            )}
            <div className="primer-option-grid grid grid-cols-3 gap-2 sm:gap-3">
              {pilot.wordStep.options.map((opt) => (
                <div
                  key={opt.id}
                  className="primer-option-card flex flex-col rounded-2xl border-2 border-[#E6D3AF] bg-[#FDFBF6] p-2 gap-1.5 sm:p-3 sm:gap-2"
                >
                  <button
                    type="button"
                    data-testid={`primer-word-opt-${opt.id}`}
                    onClick={() =>
                      handleChoiceCheck(
                        opt.isCorrect,
                        `primer_l${lessonNumber}_word`,
                        opt.label,
                        3,
                        `Точно! Это «${opt.label}».`,
                        'Послушай картинки и попробуй выбрать другую.',
                        opt.isCorrect &&
                          pilot.wordStep.displayWords.includes(opt.label.toUpperCase())
                          ? opt.label.toUpperCase()
                          : undefined
                      )
                    }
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
                    {(stepDone || opt.showLabel) && (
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
              ))}
            </div>
          </div>
        )}

        {/* STEP 4: Sentence / Read Aloud */}
        {stepIndex === 4 && (
          <div data-testid="primer-step-sentence">
            <PrimerInstruction
              promptId={pilot.sentenceStep.promptId}
              autoPlayKey={state.settings.autoPlayLessonIntro ? `${lessonNumber}:${stepIndex}` : undefined}
              spokenText={`${pilot.sentenceStep.title}. ${pilot.sentenceStep.hint}`}
              displayText={pilot.sentenceStep.title}
              soundEnabled={soundEnabled}
            />
            <div className="rounded-3xl border-2 border-[#E6D3AF] bg-[#FDFBF6] p-6 text-center space-y-3">
              <div className="font-display text-3xl sm:text-4xl font-black tracking-wide text-slate-900">
                {pilot.sentenceStep.text}
              </div>
              <p className="text-sm text-slate-600">{pilot.sentenceStep.hint}</p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    speakRussian(pilot.sentenceStep.text, soundEnabled, 0.88, 'sentence')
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
                    handleChoiceCheck(
                      true,
                      `primer_l${lessonNumber}_read`,
                      pilot.sentenceStep.text,
                      4,
                      'Здорово прочитано вслух!',
                      ''
                    )
                  }
                  className="btn-toy inline-flex min-h-11 items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 font-display text-sm font-extrabold text-white border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Прочитано вслух!
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 5: Comprehension */}
        {stepIndex === 5 && (
          <div data-testid="primer-step-comprehension">
            <PrimerInstruction
              promptId={pilot.comprehensionStep.promptId}
              autoPlayKey={state.settings.autoPlayLessonIntro ? `${lessonNumber}:${stepIndex}` : undefined}
              spokenText={pilot.comprehensionStep.question}
              displayText={pilot.comprehensionStep.question}
              soundEnabled={soundEnabled}
            />
            <div className="primer-option-grid grid grid-cols-3 gap-2 sm:gap-3">
              {pilot.comprehensionStep.options.map((opt) => (
                <div
                  key={opt.id}
                  className="primer-option-card flex flex-col rounded-2xl border-2 border-[#E6D3AF] bg-[#FDFBF6] p-2 gap-1.5 sm:p-3 sm:gap-2"
                >
                  <button
                    type="button"
                    data-testid={`primer-comp-opt-${opt.id}`}
                    onClick={() =>
                      handleChoiceCheck(
                        opt.isCorrect,
                        `primer_l${lessonNumber}_comp`,
                        opt.text,
                        5,
                        `Верно! Конечно, это «${opt.text}».`,
                        'Подумай ещё немного и выбери другой ответ.'
                      )
                    }
                    className="flex flex-col items-center gap-2 text-center cursor-pointer"
                  >
                    {opt.iconKey ? (
                      <StoryIllustration
                        illustrationKey={opt.iconKey}
                        alt={opt.text}
                        className="primer-option-visual w-full h-20 sm:h-28"
                      />
                    ) : (
                      <div className="primer-option-visual flex h-20 w-full items-center justify-center rounded-xl bg-amber-50 text-4xl sm:h-28 sm:text-5xl">
                        {opt.emoji}
                      </div>
                    )}
                    {(stepDone || opt.showLabel) && (
                      <span className="font-display text-xs sm:text-base font-black text-slate-900">
                        {opt.text}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => speakRussian(opt.text.toLowerCase(), soundEnabled, 0.9, 'word')}
                    aria-label={`Послушать слово ${opt.text}`}
                    className="primer-option-listen inline-flex min-h-9 items-center justify-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-extrabold text-sky-700 hover:bg-sky-100 sm:min-h-10 sm:px-3 sm:text-xs cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Слушать
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 6: Review */}
        {stepIndex === 6 && (
          <div data-testid="primer-step-review">
            <PrimerInstruction
              promptId={pilot.reviewStep.promptId}
              autoPlayKey={state.settings.autoPlayLessonIntro ? `${lessonNumber}:${stepIndex}` : undefined}
              spokenText={pilot.reviewStep.challengeQuestion}
              displayText={pilot.reviewStep.challengeQuestion}
              soundEnabled={soundEnabled}
            />
            <div className="flex flex-wrap gap-2">
              {pilot.reviewStep.items.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => speakRussian(item.toLowerCase(), soundEnabled, 0.88, 'syllable')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFC99B] bg-[#FDFBF6] px-3.5 py-2 font-display text-lg font-black text-slate-900 hover:border-sky-400 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5 text-sky-600" />
                  {item}
                </button>
              ))}
            </div>

            {pilot.reviewStep.choiceMedia ? (
              <div className="primer-option-grid grid grid-cols-3 gap-2 sm:gap-3">
                {pilot.reviewStep.choiceMedia.map((opt) => (
                  <div
                    key={opt.id}
                    className="primer-option-card flex flex-col rounded-2xl border-2 border-[#E6D3AF] bg-[#FDFBF6] p-2 gap-1.5 sm:p-3 sm:gap-2"
                  >
                    <button
                      type="button"
                      data-testid={`primer-review-choice-${opt.label}`}
                      onClick={() =>
                        handleChoiceCheck(
                          opt.isCorrect,
                          `primer_l${lessonNumber}_review`,
                          opt.label,
                          5,
                          'Отлично! Все шаги урока пройдены.',
                          'Послушай слова и выбери подходящую картинку.'
                        )
                      }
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
                      {(stepDone || opt.showLabel) && (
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
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E6D3AF] bg-[#FDFBF6] p-4 space-y-3">
                <div className="flex flex-wrap gap-2.5">
                  {pilot.reviewStep.choices.map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      data-testid={`primer-review-choice-${choice}`}
                      onClick={() =>
                        handleChoiceCheck(
                          choice === pilot.reviewStep.correctChoice,
                          `primer_l${lessonNumber}_review`,
                          choice,
                          5,
                          'Отлично! Все шаги урока пройдены.',
                          'Посмотри на карточки повторения и попробуй снова.'
                        )
                      }
                      className="btn-toy min-h-11 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-white px-5 py-2 font-display text-xl font-black text-slate-900 hover:border-emerald-400 cursor-pointer"
                    >
                      {choice}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Inline feedback & step advance */}
        {feedback && (
          <div
            role="status"
            className={`primer-feedback rounded-2xl border px-4 py-3 text-sm font-bold ${
              feedback.ok
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            {feedback.text}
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
            {stepIndex < STEP_LABELS.length - 1 ? 'Дальше' : 'Готово'}
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </section>
    </div>
  );
};
