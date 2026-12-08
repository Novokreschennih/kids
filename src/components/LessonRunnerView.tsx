import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { getPetProgress } from '../engine/gamification';
import { LessonNumber } from '../engine/lessons';
import { ErrorPatternId, isCurriculumLevelComplete, LearnerState, LetterPilotProgress } from '../engine/mastery';
import { scrollPageToTop } from '../utils/scroll';
import { playSoftChime } from '../utils/speech';
import { ConfettiBurst } from './ConfettiBurst';
import { FireflyIcon } from './FireflyIcon';
import { LessonPickerView } from './LessonPickerView';
import { UmkaAvatar } from './UmkaAvatar';
import { Level0Hearing } from './lessons/Level0Hearing';
import { Level1LetterPilot } from './lessons/Level1LetterPilot';
import { Level2Syllables } from './lessons/Level2Syllables';
import { Level3Words } from './lessons/Level3Words';
import { Level4Sentences } from './lessons/Level4Sentences';
import { Level5Fluency } from './lessons/Level5Fluency';
import { WarmupLesson } from './lessons/WarmupLesson';

interface LessonRunnerViewProps {
  state: LearnerState;
  activeLevel: number;
  lessonStep: 'picker' | 'active';
  selectedLesson: LessonNumber;
  completedLessons: LessonNumber[];
  isWarmup?: boolean;
  voiceResetToken: number;
  celebrationTick?: number;
  onSelectLessonStep: (step: 'picker' | 'active') => void;
  onSelectLessonNumber: (lesson: LessonNumber) => void;
  onMarkLessonCompleted: (levelId: number, lesson: LessonNumber) => void;
  onAttempt: (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    errorPattern?: ErrorPatternId;
    unlockedWord?: string;
  }) => void;
  onUpdateLetterPilot: (progress: LetterPilotProgress) => void;
  onStoryComplete: (storyId: string) => void;
  onCompleteSession: (params: {
    hadAttempts: boolean;
    levelId: number;
    levelCompleted: boolean;
  }) => void;
  onExitToMap: () => void;
  onRecordedClipChange: (hasClip: boolean) => void;
  onOpenPrimerLesson?: (lessonNumber: number) => void;
}

export const LessonRunnerView: React.FC<LessonRunnerViewProps> = ({
  state,
  activeLevel,
  lessonStep,
  selectedLesson,
  completedLessons,
  isWarmup = false,
  voiceResetToken,
  celebrationTick = 0,
  onSelectLessonStep,
  onSelectLessonNumber,
  onMarkLessonCompleted,
  onAttempt,
  onUpdateLetterPilot,
  onStoryComplete,
  onCompleteSession,
  onExitToMap,
  onRecordedClipChange,
  onOpenPrimerLesson,
}) => {
  const [sessionDone, setSessionDone] = useState(false);
  const [warmupFinished, setWarmupFinished] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);
  const [sessionAttempts, setSessionAttempts] = useState(0);
  const [sessionCorrectAttempts, setSessionCorrectAttempts] = useState(0);
  const petStage = getPetProgress(state).stage;
  const levelCompleted =
    state.completedLevelIds.includes(activeLevel) || isCurriculumLevelComplete(state, activeLevel);

  const triggerConfetti = () => {
    setConfettiKey((k) => k + 1);
    setShowConfetti(true);
  };

  const handleTrackedAttempt: LessonRunnerViewProps['onAttempt'] = (params) => {
    setSessionAttempts((c) => c + 1);
    if (params.isCorrect) {
      setSessionCorrectAttempts((c) => c + 1);
    }
    onAttempt(params);
  };

  const handleFinishMicroLesson = (fromCurriculumCompletion = true) => {
    const hadAttempts = fromCurriculumCompletion || sessionAttempts > 0;
    const isLevelSuccess = fromCurriculumCompletion || sessionCorrectAttempts > 0;
    onCompleteSession({
      hadAttempts,
      levelId: activeLevel,
      levelCompleted: !isWarmup && fromCurriculumCompletion,
    });
    setWarmupFinished(isWarmup && fromCurriculumCompletion);
    setSessionDone(true);
    scrollPageToTop();
    if (isLevelSuccess) {
      triggerConfetti();
      playSoftChime('celebrate', state.settings.soundEnabled);
    }
  };

  if (sessionDone) {
    return (
      <>
        <ConfettiBurst
          key={confettiKey}
          active={showConfetti}
          onComplete={() => setShowConfetti(false)}
        />
        <div className="flex-1 flex flex-col justify-center py-4">
          <div
            className="animate-card-pop max-w-xl w-full mx-auto hc-surface bg-gradient-to-b from-[#FFF8EB] via-[#FDFBF6] to-[#ECFDF5] border-2 border-[#D4B47A] rounded-3xl p-6 sm:p-8 text-center space-y-5 shadow-[0_18px_48px_rgba(88,63,28,0.16)]"
            data-testid="lesson-complete-card"
          >
          <div className="flex items-center justify-center gap-4">
            <UmkaAvatar size="lg" stage={petStage} celebrateTick={celebrationTick + 1} />
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 border-2 border-emerald-300 flex items-center justify-center text-emerald-700 shadow-xs">
              <CheckCircle2 className="w-9 h-9" />
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900">
              {warmupFinished
                ? 'Разминка дня завершена!'
                : levelCompleted
                  ? 'Уровень успешно завершён!'
                  : 'Тренировка завершена!'}
            </h2>
            <p className="text-sm sm:text-base text-slate-700">
              {warmupFinished
                ? 'Отличная разминка! Умка получил светлячков за все задания.'
                : levelCompleted
                  ? 'Все задания уровня выполнены — Умка гордится тобой!'
                  : 'Выполни все задания уровня, чтобы открыть новых светлячков для Умки.'}{' '}
              Прочитано слов:{' '}
              <strong className="font-mono-num text-slate-950">{state.unlockedWords.length}</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSessionDone(false);
                setSessionAttempts(0);
                setSessionCorrectAttempts(0);
                setShowConfetti(false);
                onExitToMap();
              }}
              className="btn-toy min-h-11 px-6 py-2.5 rounded-2xl bg-sky-500 text-white font-display font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
            >
              На карту пути
            </button>
            {!isWarmup && (
              <button
                type="button"
                onClick={() => {
                  setSessionDone(false);
                  setSessionAttempts(0);
                  setSessionCorrectAttempts(0);
                  onSelectLessonStep('picker');
                }}
                className="btn-toy min-h-11 px-5 py-2.5 rounded-2xl border-2 border-b-4 border-[#DEC79F] bg-[#FDFBF6] text-slate-800 font-display font-bold hover:bg-[#FFF8EB] cursor-pointer"
              >
                К урокам
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSessionDone(false);
                setSessionAttempts(0);
                setSessionCorrectAttempts(0);
              }}
              className="btn-toy min-h-11 px-5 py-2.5 rounded-2xl border-2 border-b-4 border-emerald-300 bg-emerald-50 text-emerald-900 font-display font-bold hover:bg-emerald-100 cursor-pointer"
            >
              Позаниматься ещё
            </button>
          </div>
        </div>
        </div>
      </>
    );
  }

  if (!isWarmup && lessonStep === 'picker') {
    return (
      <div className="flex-1 flex flex-col" data-testid="lesson-runner-view">
        <LessonPickerView
          levelId={activeLevel}
          state={state}
          activeLesson={selectedLesson}
          completedLessons={completedLessons}
          onBackToMap={onExitToMap}
          onSelectLesson={(lessonNum) => {
            setSessionAttempts(0);
            setSessionCorrectAttempts(0);
            setShowConfetti(false);
            setWarmupFinished(false);
            if (activeLevel === 1 && (lessonNum === 1 || lessonNum === 2 || lessonNum === 3) && state.letterPilot.stage !== lessonNum) {
              onUpdateLetterPilot({
                ...state.letterPilot,
                stage: lessonNum,
                trials: 0,
              });
            }
            onSelectLessonNumber(lessonNum);
            onSelectLessonStep('active');
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col gap-2.5 sm:gap-4" data-testid="lesson-runner-view">
      <ConfettiBurst
        key={confettiKey}
        active={showConfetti}
        onComplete={() => setShowConfetti(false)}
      />

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setShowConfetti(false);
            if (isWarmup) {
              onExitToMap();
            } else {
              onSelectLessonStep('picker');
            }
          }}
          aria-label={isWarmup ? 'Вернуться к карте пути' : 'Вернуться к выбору уроков'}
          className="btn-toy inline-flex min-h-11 items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#FDFBF6]/95 border-2 border-b-4 border-[#DFC99B] text-sm font-extrabold text-slate-800 hover:text-sky-800 hover:border-sky-400 cursor-pointer shrink-0 shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          Назад
        </button>

        <div className="inline-flex items-center gap-2 rounded-2xl bg-[#FDFBF6]/95 border-2 border-[#DFC99B] px-3 py-1.5 shadow-xs">
          <span className="font-display text-sm font-black text-slate-900">
            {isWarmup ? 'Разминка' : `Урок ${selectedLesson}`}
          </span>
          <span className="text-[#D8BC91]" aria-hidden="true">·</span>
          <span
            className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50/95 px-2 py-0.5 text-xs sm:text-sm font-black text-amber-950"
            data-testid="lesson-firefly-badge"
          >
            <FireflyIcon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
            <span className="font-mono-num">{state.experience}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            if (sessionAttempts > 0) {
              handleFinishMicroLesson(false);
            } else {
              setShowConfetti(false);
              if (isWarmup) {
                onExitToMap();
              } else {
                onSelectLessonStep('picker');
              }
            }
          }}
          aria-label={sessionAttempts > 0 ? 'Завершить урок' : 'Выйти из урока'}
          className="btn-toy min-h-11 px-3.5 py-2 rounded-2xl border-2 border-b-4 border-emerald-400 bg-emerald-50 text-emerald-900 text-xs font-extrabold hover:bg-emerald-100 cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
        >
          {sessionAttempts > 0 ? 'Завершить' : 'Выйти'}
        </button>
      </div>

      <div className="flex-1 flex flex-col justify-center">
        {isWarmup ? (
        <WarmupLesson
          state={state}
          soundEnabled={state.settings.soundEnabled}
          autoPlayIntro={state.settings.autoPlayLessonIntro}
          onAttempt={handleTrackedAttempt}
          onFinishWarmup={() => handleFinishMicroLesson(true)}
        />
      ) : (
        <>
          {activeLevel === 0 && (
            <Level0Hearing
              state={state}
              soundEnabled={state.settings.soundEnabled}
              autoPlayIntro={state.settings.autoPlayLessonIntro}
              selectedLesson={selectedLesson}
              completedLessons={completedLessons}
              hideSubNav
              onSelectLesson={onSelectLessonNumber}
              onLessonComplete={(lessonNum) => onMarkLessonCompleted(0, lessonNum)}
              onBackToLessons={() => onSelectLessonStep('picker')}
              onAttempt={handleTrackedAttempt}
              onFinishMicroLesson={() => handleFinishMicroLesson(true)}
            />
          )}

          {activeLevel === 1 && (
            <Level1LetterPilot
              state={state}
              soundEnabled={state.settings.soundEnabled}
              autoPlayIntro={state.settings.autoPlayLessonIntro}
              hideHeaderOverview
              onAttempt={handleTrackedAttempt}
              onUpdateLetterPilot={onUpdateLetterPilot}
              onExitToMap={onExitToMap}
              onBackToLessons={() => onSelectLessonStep('picker')}
              onOpenConsonants={onOpenPrimerLesson ? () => onOpenPrimerLesson(8) : undefined}
            />
          )}

          {activeLevel === 2 && (
            <Level2Syllables
              state={state}
              soundEnabled={state.settings.soundEnabled}
              autoPlayIntro={state.settings.autoPlayLessonIntro}
              selectedLesson={selectedLesson}
              completedLessons={completedLessons}
              hideSubNav
              onSelectLesson={onSelectLessonNumber}
              onLessonComplete={(lessonNum) => onMarkLessonCompleted(2, lessonNum)}
              onBackToLessons={() => onSelectLessonStep('picker')}
              onAttempt={handleTrackedAttempt}
              onFinishMicroLesson={() => handleFinishMicroLesson(true)}
            />
          )}

          {activeLevel === 3 && (
            <Level3Words
              state={state}
              soundEnabled={state.settings.soundEnabled}
              autoPlayIntro={state.settings.autoPlayLessonIntro}
              selectedLesson={selectedLesson}
              completedLessons={completedLessons}
              hideSubNav
              onSelectLesson={onSelectLessonNumber}
              onLessonComplete={(lessonNum) => onMarkLessonCompleted(3, lessonNum)}
              onBackToLessons={() => onSelectLessonStep('picker')}
              onAttempt={handleTrackedAttempt}
              onFinishMicroLesson={() => handleFinishMicroLesson(true)}
            />
          )}

          {activeLevel === 4 && (
            <Level4Sentences
              soundEnabled={state.settings.soundEnabled}
              autoPlayIntro={state.settings.autoPlayLessonIntro}
              selectedLesson={selectedLesson}
              completedLessons={completedLessons}
              hideSubNav
              onSelectLesson={onSelectLessonNumber}
              onLessonComplete={(lessonNum) => onMarkLessonCompleted(4, lessonNum)}
              onBackToLessons={() => onSelectLessonStep('picker')}
              onAttempt={handleTrackedAttempt}
              onFinishMicroLesson={() => handleFinishMicroLesson(true)}
            />
          )}

          {activeLevel === 5 && (
            <Level5Fluency
              state={state}
              soundEnabled={state.settings.soundEnabled}
              autoPlayIntro={state.settings.autoPlayLessonIntro}
              localVoiceConsent={state.settings.localVoiceConsent}
              voiceResetToken={voiceResetToken}
              selectedLesson={selectedLesson}
              completedLessons={completedLessons}
              hideSubNav
              onSelectLesson={onSelectLessonNumber}
              onLessonComplete={(lessonNum) => onMarkLessonCompleted(5, lessonNum)}
              onBackToLessons={() => onSelectLessonStep('picker')}
              onAttempt={handleTrackedAttempt}
              onStoryComplete={onStoryComplete}
              onFinishMicroLesson={() => handleFinishMicroLesson(true)}
              onRecordedClipChange={onRecordedClipChange}
            />
          )}
        </>
      )}
      </div>
    </div>
  );
};
