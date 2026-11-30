import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';
import { LEVELS } from '../engine/curriculum';
import { ErrorPatternId, LearnerState } from '../engine/mastery';
import { playSoftChime } from '../utils/speech';
import { ConfettiBurst } from './ConfettiBurst';
import { Level0Hearing } from './lessons/Level0Hearing';
import { Level1Letters } from './lessons/Level1Letters';
import { Level2Syllables } from './lessons/Level2Syllables';
import { Level3Words } from './lessons/Level3Words';
import { Level4Sentences } from './lessons/Level4Sentences';
import { Level5Fluency } from './lessons/Level5Fluency';

interface LessonRunnerViewProps {
  state: LearnerState;
  activeLevel: number;
  voiceResetToken: number;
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
  onCompleteSession: (hadAttempts: boolean) => void;
  onExitToMap: () => void;
  onRecordedClipChange: (hasClip: boolean) => void;
}

export const LessonRunnerView: React.FC<LessonRunnerViewProps> = ({
  state,
  activeLevel,
  voiceResetToken,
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
    onCompleteSession(hadAttempts);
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
          className="max-w-xl mx-auto hc-surface bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-6"
          data-testid="lesson-complete-card"
        >
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-700">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-3xl font-bold text-slate-900">Уровень успешно завершён!</h2>
            <p className="text-slate-600">
              Отличная короткая тренировка без усталости. Прочитано слов самостоятельно:{' '}
              <strong className="font-mono-num text-slate-900">{state.unlockedWords.length}</strong>.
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
              className="px-6 py-3 rounded-xl bg-sky-600 text-white font-bold hover:bg-sky-700 transition-colors cursor-pointer"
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
              className="px-5 py-3 rounded-xl border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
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

      {/* Level switcher & back button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => {
            setShowConfetti(false);
            onExitToMap();
          }}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          К карте уровней
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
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
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeLevel === lvl.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl.id}. {lvl.title}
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-900 text-xs font-semibold hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
            {sessionAttempts > 0 ? 'Завершить урок' : 'Выйти из урока'}
          </button>
        </div>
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
