import React, { useEffect, useRef, useState } from 'react';
import { CHILD_GREETING_TEMPLATE } from '../engine/lessons';
import { LearnerState } from '../engine/mastery';
import { formatFireflies, getPetProgress } from '../engine/gamification';
import {
  getLocalSpeechClipPath,
  playSoftChime,
  speakRussian,
  speakSpeechSequence,
} from '../utils/speech';
import { FireflyIcon } from './FireflyIcon';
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

    setStageMessage(`Подарок для Умки: ${progress.stageName}!`);
    const timer = window.setTimeout(() => setStageMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [progress.stage, progress.stageName]);

  const firefliesToNext = progress.nextThreshold === null
    ? 0
    : Math.max(0, progress.nextThreshold - progress.experience);

  const handleUmkaChirp = () => {
    setTapBounceTick((t) => t + 1);
    playSoftChime('celebrate', state.settings.soundEnabled);
    const name = state.childName.trim() || 'Малыш';
    const fullGreeting = `Привет, ${name}! Давай поиграем со звуками!`;
    if (getLocalSpeechClipPath(fullGreeting, 'sentence')) {
      speakRussian(fullGreeting, state.settings.soundEnabled, 0.9, 'sentence');
      return;
    }
    speakSpeechSequence(
      [
        { text: name, kind: 'child', rate: 0.9 },
        { text: CHILD_GREETING_TEMPLATE, kind: 'sentence', rate: 0.9 },
      ],
      state.settings.soundEnabled,
      fullGreeting,
      0.9,
      'child'
    );
  };

  return (
    <section
      className={`companion-pet hc-surface overflow-visible rounded-2xl border-2 border-[#DFC99B] bg-gradient-to-r from-[#FFF8EB]/95 via-[#FDFBF6]/95 to-[#F4FBE9]/90 shadow-sm ${
        compact ? 'mb-3 p-2' : 'mb-2.5 sm:mb-3 p-2.5 sm:px-4 sm:py-3'
      }`}
      aria-label="Совёнок Умка и светлячки"
    >
      <div className="flex items-center gap-2.5 sm:gap-4">
        <UmkaAvatar
          size={compact ? 'sm' : 'md'}
          stage={progress.stage}
          fireflyCount={progress.experience}
          celebrateTick={celebrateTick + tapBounceTick}
          onClick={handleUmkaChirp}
          title="Нажми на Умку!"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              {compact ? (
                <h2 className="sr-only">{`${progress.stageName}, ${formatFireflies(progress.experience)}`}</h2>
              ) : (
                <h2 className="font-display text-sm sm:text-lg font-black leading-tight text-slate-900 truncate">
                  {progress.stageName}
                </h2>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {xpDelta !== null && (
                <span
                  data-testid="firefly-delta-badge"
                  className="animate-card-pop inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs sm:text-sm font-black text-emerald-700 shadow-2xs"
                >
                  +{xpDelta}
                  <FireflyIcon className="w-5 h-5" />
                </span>
              )}
              <p
                data-testid="firefly-count"
                className="hc-muted whitespace-nowrap inline-flex items-center gap-1.5 rounded-2xl border border-amber-300/90 bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-100/90 px-2.5 sm:px-3 py-0.5 sm:py-1 text-xs sm:text-base font-black text-amber-950 shadow-2xs"
              >
                <FireflyIcon className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 drop-shadow-[0_2px_6px_rgba(245,158,11,0.45)]" />
                <span className="font-mono-num">{formatFireflies(progress.experience)}</span>
              </p>
            </div>
          </div>

          <div
            className={`${compact ? 'mt-0' : 'mt-1.5'} relative h-3.5 sm:h-4 overflow-hidden rounded-full border border-amber-200/90 bg-amber-100/90`}
            role="progressbar"
            aria-label="Светлячки до подарка Умке"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.progressPct}
            aria-valuetext={progress.nextThreshold === null
              ? 'Все подарки Умки открыты'
              : `${progress.progressPct}%, до подарка ещё ${formatFireflies(firefliesToNext)}`}
          >
            <div
              className="companion-pet-progress relative h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-400 to-sky-400"
              style={{ width: `${Math.max(progress.progressPct, progress.experience > 0 ? 6 : 0)}%` }}
            >
              {progress.experience > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full bg-amber-50 shadow-[0_0_10px_3px_rgba(253,224,71,0.95)]"
                />
              )}
            </div>
          </div>

          {!compact && (
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="hc-muted text-[11px] sm:text-xs font-semibold leading-snug text-slate-600 truncate">
                {progress.nextAccessory
                  ? `Ещё ${formatFireflies(firefliesToNext)} — ${progress.nextAccessory.label.toLowerCase()}`
                  : 'Все подарки открыты — Умка сияет!'}
              </p>
              <span
                className="hidden sm:inline text-[11px] font-bold text-amber-800/85 whitespace-nowrap shrink-0"
                aria-label={`Открыто подарков Умки: ${progress.stage} из 4`}
              >
                Подарки: {progress.stage}/4
              </span>
            </div>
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
