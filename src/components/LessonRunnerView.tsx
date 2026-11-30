import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { LEVELS } from '../engine/curriculum';
import { getPetProgress } from '../engine/gamification';
import { ErrorPatternId, isCurriculumLevelComplete, LearnerState } from '../engine/mastery';
import { playSoftChime } from '../utils/speech';
import { ConfettiBurst } from './ConfettiBurst';
import { UmkaAvatar } from './UmkaAvatar';
import { Level0Hearing } from './lessons/Level0Hearing';
import { Level1Letters } from './lessons/Level1Letters';
import { Level2Syllables } from './lessons/Level2Syllables';
import { Level3Words } from './lessons/Level3Words';
import { Level4Sentences } from './lessons/Level4Sentences';
import { Level5Fluency } from './lessons/Level5Fluency';

const LEVEL_SHORT_TITLES: Record<number, string> = {
  0: 'Слух',
  1: 'Звуки',
  2: 'Слоги',
  3: 'Слова',
  4: 'Фразы',
  5: 'Истории',
};

interface LessonRunnerViewProps {
  state: LearnerState;
  activeLevel: number;
  voiceResetToken: number;
  celebrationTick?: number;
  onSelectLevel: (levelId: number) => void;
  onAttempt: (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    errorPattern?: ErrorPatternId;
    unlockedWord?: string;
  }) => void;
  onStoryComplete: (storyId: string) => void;
  onCompleteSession: (params: {
    hadAttempts: boolean;
    levelId: number;
    levelCompleted: boolean;
  }) => void;
  onExitToMap: () => void;
  onRecordedClipChange: (hasClip: boolean) => void;
}

export const LessonRunnerView: React.FC<LessonRunnerViewProps> = ({
  state,
  activeLevel,
  voiceResetToken,
  celebrationTick = 0,
  onSelectLevel,
  onAttempt,
  onStoryComplete,
  onCompleteSession,
  onExitToMap,
  onRecordedClipChange,
}) => {
  const [sessionDone, setSessionDone] = useState(false);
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
      levelCompleted: fromCurriculumCompletion,
    });
    setSessionDone(true);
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
        <div
          className="animate-card-pop max-w-xl mx-auto hc-surface bg-gradient-to-b from-amber-50/70 via-white to-emerald-50/50 border-2 border-emerald-300 rounded-3xl p-8 text-center space-y-6 shadow-sm"
          data-testid="lesson-complete-card"
        >
          <div className="flex items-center justify-center gap-4">
            <UmkaAvatar size="lg" stage={petStage} celebrateTick={celebrationTick + 1} />
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 border-2 border-emerald-300 flex items-center justify-center text-emerald-700">
              <CheckCircle2 className="w-9 h-9" />
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-3xl font-black text-slate-900">
              {levelCompleted ? 'Уровень успешно завершён!' : 'Тренировка завершена!'}
            </h2>
            <p className="text-slate-700">
              {levelCompleted
                ? 'Все задания уровня выполнены — Умка гордится тобой!'
                : 'Чтобы получить опыт Умки, выполни правильно каждое задание этого уровня.'}{' '}
              Прочитано слов самостоятельно:{' '}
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
              className="btn-toy px-6 py-3 rounded-2xl bg-sky-500 text-white font-display font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
            >
              На карту пути
            </button>
            <button
              type="button"
              onClick={() => {
                setSessionDone(false);
                setSessionAttempts(0);
                setSessionCorrectAttempts(0);
              }}
              className="btn-toy px-5 py-3 rounded-2xl border-2 border-b-4 border-slate-300 bg-white text-slate-800 font-display font-bold hover:bg-slate-50 cursor-pointer"
            >
              Позаниматься ещё
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="space-y-6" data-testid="lesson-runner-view">
      <ConfettiBurst
        key={confettiKey}
        active={showConfetti}
        onComplete={() => setShowConfetti(false)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setShowConfetti(false);
            onExitToMap();
          }}
          aria-label="Вернуться к карте уровней"
          className="btn-toy inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-b-2 border-slate-300 text-sm font-bold text-slate-700 hover:text-sky-700 hover:border-sky-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Назад
        </button>

        <div className="order-last flex w-full flex-nowrap items-center gap-1 overflow-x-auto p-1.5 bg-white/90 border border-sky-200 rounded-2xl sm:order-none sm:w-auto">
          {LEVELS.map((lvl) => (
            <button
              key={lvl.id}
              type="button"
              onClick={() => {
                setSessionAttempts(0);
                setSessionCorrectAttempts(0);
                setShowConfetti(false);
                onSelectLevel(lvl.id);
              }}
              aria-label={`Уровень ${lvl.id}: ${lvl.title}`}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeLevel === lvl.id
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-slate-600 hover:text-sky-700 hover:bg-sky-50'
              }`}
            >
              {lvl.id}. {LEVEL_SHORT_TITLES[lvl.id] ?? lvl.title}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (sessionAttempts > 0) {
              handleFinishMicroLesson(false);
            } else {
              setShowConfetti(false);
              onExitToMap();
            }
          }}
          aria-label={sessionAttempts > 0 ? 'Завершить урок' : 'Выйти из урока'}
          className="btn-toy px-3.5 py-2 rounded-xl border border-b-4 border-emerald-400 bg-emerald-50 text-emerald-900 text-xs font-extrabold hover:bg-emerald-100 cursor-pointer whitespace-nowrap shrink-0"
        >
          {sessionAttempts > 0 ? 'Завершить' : 'Выйти'}
        </button>
      </div>

      {activeLevel === 0 && (
        <Level0Hearing
          state={state}
          soundEnabled={state.settings.soundEnabled}
          onAttempt={handleTrackedAttempt}
          onFinishMicroLesson={() => handleFinishMicroLesson(true)}
        />
      )}

      {activeLevel === 1 && (
        <Level1Letters
          state={state}
          soundEnabled={state.settings.soundEnabled}
          onAttempt={handleTrackedAttempt}
          onFinishMicroLesson={() => handleFinishMicroLesson(true)}
        />
      )}

      {activeLevel === 2 && (
        <Level2Syllables
          state={state}
          soundEnabled={state.settings.soundEnabled}
          onAttempt={handleTrackedAttempt}
          onFinishMicroLesson={() => handleFinishMicroLesson(true)}
        />
      )}

      {activeLevel === 3 && (
        <Level3Words
          state={state}
          soundEnabled={state.settings.soundEnabled}
          onAttempt={handleTrackedAttempt}
          onFinishMicroLesson={() => handleFinishMicroLesson(true)}
        />
      )}

      {activeLevel === 4 && (
        <Level4Sentences
          soundEnabled={state.settings.soundEnabled}
          onAttempt={handleTrackedAttempt}
          onFinishMicroLesson={() => handleFinishMicroLesson(true)}
        />
      )}

      {activeLevel === 5 && (
        <Level5Fluency
          state={state}
          soundEnabled={state.settings.soundEnabled}
          localVoiceConsent={state.settings.localVoiceConsent}
          voiceResetToken={voiceResetToken}
          onAttempt={handleTrackedAttempt}
          onStoryComplete={onStoryComplete}
          onFinishMicroLesson={() => handleFinishMicroLesson(true)}
          onRecordedClipChange={onRecordedClipChange}
        />
      )}
    </div>
  );
};
