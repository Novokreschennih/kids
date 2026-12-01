import React, { useEffect, useRef, useState } from 'react';
import { LearnerState } from '../engine/mastery';
import { getPetProgress } from '../engine/gamification';
import { playSoftChime } from '../utils/speech';
import { UmkaAvatar } from './UmkaAvatar';

interface CompanionPetProps {
  state: LearnerState;
  celebrateTick?: number;
  compact?: boolean;
}

export const CompanionPet: React.FC<CompanionPetProps> = ({
  state,
  celebrateTick = 0,
  compact = false,
}) => {
  const progress = getPetProgress(state);
  const previousStageRef = useRef(progress.stage);
  const previousXpRef = useRef(progress.experience);
  const [stageMessage, setStageMessage] = useState<string | null>(null);
  const [xpDelta, setXpDelta] = useState<number | null>(null);
  const [tapBounceTick, setTapBounceTick] = useState(0);

  useEffect(() => {
    const previousXp = previousXpRef.current;
    previousXpRef.current = progress.experience;
    const diff = progress.experience - previousXp;
    if (diff > 0) {
      setXpDelta(diff);
      const timer = window.setTimeout(() => setXpDelta(null), 2200);
      return () => window.clearTimeout(timer);
    }
  }, [progress.experience]);

  useEffect(() => {
    const previousStage = previousStageRef.current;
    previousStageRef.current = progress.stage;

    if (progress.stage <= previousStage) {
      setStageMessage(null);
      return;
    }

    setStageMessage(`Новая стадия: ${progress.stageName}!`);
    const timer = window.setTimeout(() => setStageMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [progress.stage, progress.stageName]);

  const xpToNext = progress.nextThreshold === null
    ? 0
    : Math.max(0, progress.nextThreshold - progress.experience);

  const handleUmkaChirp = () => {
    setTapBounceTick((t) => t + 1);
    playSoftChime('tap', state.settings.soundEnabled);
  };

  return (
    <section
      className={`companion-pet hc-surface overflow-visible rounded-2xl border-2 border-amber-200 bg-gradient-to-r from-amber-50/95 via-white to-sky-50/80 shadow-sm ${
        compact ? 'mb-4 p-2' : 'mb-6 p-3 sm:p-4'
      }`}
      aria-label="Развитие совёнка Умки"
    >
      <div className="flex items-center gap-3 sm:gap-4">
        <UmkaAvatar
          size={compact ? 'sm' : 'md'}
          stage={progress.stage}
          celebrateTick={celebrateTick + tapBounceTick}
          onClick={handleUmkaChirp}
          title="Умка всегда рядом!"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <div className="min-w-0">
              {compact ? (
                <h2 className="sr-only">{`${progress.stageName}, ${progress.experience} опыта`}</h2>
              ) : (
                <>
                  <p className="text-xs font-bold uppercase tracking-wide text-amber-800">Твой питомец</p>
                  <h2 className="font-display text-base sm:text-lg font-black leading-tight text-slate-900">
                    {progress.stageName}
                  </h2>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              {xpDelta !== null && (
                <span
                  data-testid="xp-delta-badge"
                  className="animate-card-pop inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-xs font-black text-emerald-800"
                >
                  +{xpDelta} XP
                </span>
              )}
              <p className="hc-muted whitespace-nowrap text-sm font-extrabold text-slate-700">
                <span className="font-mono-num">{progress.experience}</span> XP
              </p>
            </div>
          </div>

          <div
            className={`${compact ? 'mt-0' : 'mt-2'} h-2.5 overflow-hidden rounded-full border border-amber-200 bg-amber-100`}
            role="progressbar"
            aria-label="Прогресс до следующей стадии Умки"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.progressPct}
            aria-valuetext={progress.nextThreshold === null
              ? 'Все стадии Умки открыты'
              : `${progress.progressPct}%, ещё ${xpToNext} XP`}
          >
            <div
              className="companion-pet-progress h-full rounded-full bg-gradient-to-r from-amber-400 to-sky-400"
              style={{ width: `${progress.progressPct}%` }}
            />
          </div>

          {!compact && (
            <p className="hc-muted mt-1.5 text-xs sm:text-sm font-semibold leading-snug text-slate-600">
              {progress.nextAccessory
                ? `Ещё ${xpToNext} XP — ${progress.nextAccessory.label.toLowerCase()}`
                : 'Все награды открыты — Умка гордится тобой!'}
            </p>
          )}

          <div aria-live="polite" aria-atomic="true">
            {!compact && stageMessage && (
              <p className="animate-pet-stage-message mt-1 text-xs font-bold text-emerald-800">
                {stageMessage}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
