import React, { useCallback, useState } from 'react';
import { ArrowLeft, ChevronRight, Lock, Play, Sparkles, Star } from 'lucide-react';
import {
  ADVENTURE_LEVEL_COUNT,
  ADVENTURE_LEVELS,
  highestUnlockedAdventureLevel,
  isAdventureLevelUnlocked,
} from '../engine/adventure';
import {
  getAdventureTotals,
  normalizeAdventureProgress,
  type LearnerState,
} from '../engine/mastery';
import { scrollPageToTop } from '../utils/scroll';
import { playUiChime } from '../utils/speech';
import { AdventureRunnerView } from './adventure/AdventureRunnerView';

interface AdventureViewProps {
  state: LearnerState;
  initialLevelNumber?: number | null;
  onCompleteLevel: (
    levelNumber: number,
    result: { stars: number; acorns: number; mistakes: number }
  ) => void;
  onBackToMap: () => void;
}

export const AdventureView: React.FC<AdventureViewProps> = ({
  state,
  initialLevelNumber = null,
  onCompleteLevel,
  onBackToMap,
}) => {
  const progress = normalizeAdventureProgress(state.adventure);
  const completed = progress.completedLevelNumbers;
  const totals = getAdventureTotals(progress);
  const highestUnlocked = highestUnlockedAdventureLevel(completed);
  const currentLevelNumber = progress.currentLevelNumber;
  const currentLevel = ADVENTURE_LEVELS.find((level) => level.levelNumber === currentLevelNumber) ?? ADVENTURE_LEVELS[0];
  const allCompleted = totals.completed >= ADVENTURE_LEVEL_COUNT;

  const [playingLevel, setPlayingLevel] = useState<number | null>(() => {
    if (
      initialLevelNumber &&
      Number.isInteger(initialLevelNumber) &&
      isAdventureLevelUnlocked(completed, initialLevelNumber)
    ) {
      return initialLevelNumber;
    }
    return null;
  });
  const [runNonce, setRunNonce] = useState(0);

  const startLevel = useCallback(
    (levelNumber: number) => {
      if (!isAdventureLevelUnlocked(completed, levelNumber)) return;
      playUiChime('tap');
      setPlayingLevel(levelNumber);
      setRunNonce((value) => value + 1);
      scrollPageToTop();
    },
    [completed]
  );

  if (playingLevel !== null) {
    const nextAvailable =
      playingLevel < ADVENTURE_LEVEL_COUNT && isAdventureLevelUnlocked(completed, playingLevel + 1);
    return (
      <AdventureRunnerView
        key={`${playingLevel}-${runNonce}`}
        levelNumber={playingLevel}
        soundEnabled={state.settings.soundEnabled}
        quietAnimations={state.settings.quietAnimations}
        hasNextLevel={nextAvailable}
        onCompleteLevel={onCompleteLevel}
        onExitTrail={() => {
          setPlayingLevel(null);
          scrollPageToTop();
        }}
        onExitToMap={onBackToMap}
        onPlayLevel={startLevel}
      />
    );
  }

  return (
    <div className="max-w-5xl w-full mx-auto space-y-5" data-testid="adventure-view">
      {/* Шапка */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToMap}
          className="btn-toy inline-flex min-h-11 items-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6]/95 px-4 py-2 text-sm font-extrabold text-slate-800 hover:border-sky-400 cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          На карту
        </button>
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <div className="inline-flex items-center gap-2 rounded-2xl border border-[#DFC99B] bg-[#FDFBF6]/95 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-800">
            <Sparkles className="h-4 w-4 text-emerald-600" />
            <span>
              Полян: <span className="font-mono-num">{totals.completed}</span> из {totals.totalLevels}
            </span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-2xl border border-[#DFC99B] bg-[#FDFBF6]/95 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-800">
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
            <span>
              Звёзд: <span className="font-mono-num">{totals.stars}</span> из {totals.maxStars}
            </span>
          </div>
        </div>
      </div>

      {/* Пролог */}
      <section className="hc-surface relative overflow-hidden rounded-3xl border-2 border-[#D4B47A] bg-gradient-to-br from-[#EAF7FF] via-[#FFF9EE] to-[#EAF9E4] p-5 sm:p-6 shadow-[0_14px_38px_rgba(88,63,28,0.12)]">
        <div className="pointer-events-none absolute -right-3 -top-4 hidden text-[110px] leading-none opacity-20 sm:block" aria-hidden>
          🌳
        </div>
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-3 py-0.5 text-xs font-extrabold text-emerald-900">
              <Sparkles className="h-3.5 w-3.5" />
              Приключение · Тропа Умки
            </div>
            <h1 className="font-display text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              Помоги лисёнку Тише пройти лесную тропу
            </h1>
            <p className="max-w-2xl text-sm font-semibold leading-relaxed text-slate-700 sm:text-base">
              <span aria-hidden>🦊</span> Тиша бежит по лесу, перепрыгивает ручьи и пеньки, собирает жёлуди, а{' '}
              <span aria-hidden>🦉</span> Умка голосом подсказывает задания. На каждой поляне — «ворота знаний»: слушай
              звуки, находи буквы, собирай слоги и читай первые слова. Ошибка не страшна — попробуй ещё раз!
            </p>
            <p className="text-xs font-bold text-slate-600 sm:text-sm">
              Буквы на полянках идут в том же порядке, что и в «Букваре»: от звуков и гласных к первым слогам и словам.
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
            <div className="hidden items-center justify-center gap-1 sm:flex" aria-hidden>
              <span className="text-5xl leading-none">🦊</span>
              <span className="text-4xl leading-none">🦉</span>
            </div>
            <button
              type="button"
              data-testid="adventure-play-next"
              onClick={() => startLevel(currentLevelNumber)}
              className="btn-toy inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-6 py-2.5 font-display text-base font-extrabold text-white hover:bg-sky-600 cursor-pointer whitespace-nowrap"
            >
              <Play className="h-5 w-5 fill-current" />
              {allCompleted ? 'Играть поляну 8' : `Играть поляну ${currentLevelNumber}`}
            </button>
            <span className="text-center text-[11px] font-bold text-slate-600 sm:text-right">
              {allCompleted
                ? 'Все поляны пройдены! Можно переигрывать любую и добирать звёзды.'
                : `Сейчас: ${currentLevel.title}`}
            </span>
          </div>
        </div>
      </section>

      {/* Тропа из 8 полян */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="adventure-trail">
        {ADVENTURE_LEVELS.map((level) => {
          const unlocked = level.levelNumber <= highestUnlocked || completed.includes(level.levelNumber);
          const isCompleted = completed.includes(level.levelNumber);
          const isCurrent = unlocked && !isCompleted && level.levelNumber === highestUnlocked;
          const stars = progress.starsByLevel[level.levelNumber] ?? 0;
          const acorns = progress.acornsByLevel[level.levelNumber] ?? 0;
          const badgeEmoji = level.letter ? level.letter : '🔊';
          return (
            <button
              key={level.levelNumber}
              type="button"
              data-testid={`adventure-level-${level.levelNumber}`}
              disabled={!unlocked}
              onClick={() => startLevel(level.levelNumber)}
              aria-label={`Поляна ${level.levelNumber}: ${level.title}${unlocked ? '' : ' (закрыта)'}`}
              className={`group relative flex flex-col gap-2 rounded-3xl border-2 p-4 text-left transition-all ${
                unlocked
                  ? isCurrent
                    ? 'border-amber-400 bg-gradient-to-br from-[#FFF9EA] to-[#FDFBF6] shadow-[0_10px_26px_rgba(245,158,11,0.2)] hover:-translate-y-0.5 hover:border-sky-400 cursor-pointer'
                    : 'border-[#D4B47A] bg-gradient-to-br from-[#FFF9EE] to-[#FDFBF6] hover:-translate-y-0.5 hover:border-sky-400 cursor-pointer'
                  : 'border-slate-200 bg-white/70 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${
                    isCompleted
                      ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
                      : isCurrent
                        ? 'border-amber-300 bg-amber-100 text-amber-900'
                        : 'border-slate-200 bg-slate-100 text-slate-600'
                  }`}
                >
                  Поляна {level.levelNumber}
                </span>
                {unlocked ? (
                  <span
                    aria-hidden
                    className="font-display inline-flex h-9 min-w-9 items-center justify-center rounded-xl border-2 border-[#E3C995] bg-white px-2 text-xl font-black text-slate-800 shadow-sm"
                  >
                    {badgeEmoji}
                  </span>
                ) : (
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-400">
                    <Lock className="h-4 w-4" />
                  </span>
                )}
              </div>
              <div>
                <div className="font-display text-lg font-black leading-tight text-slate-900">{level.title}</div>
                <div className="mt-0.5 text-xs font-semibold leading-snug text-slate-600">{level.subtitle}</div>
              </div>
              <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                <span className="inline-flex items-center gap-0.5" aria-label={`Звёзд: ${stars} из 3`}>
                  {[0, 140, 280].map((delay, index) => (
                    <Star
                      key={delay}
                      className={`h-5 w-5 ${
                        index < stars ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                      }`}
                    />
                  ))}
                </span>
                {isCompleted ? (
                  <span className="text-[11px] font-extrabold text-emerald-700">
                    🌰 {acorns}/2 · ещё раз
                  </span>
                ) : unlocked ? (
                  <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-sky-700">
                    Играть
                    <ChevronRight className="h-4 w-4" />
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-slate-500">Закрыта</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-center text-xs font-semibold text-slate-500">
        Поляны открываются по порядку. Пройденные можно переигрывать: 1 звезда — пройти поляну, +1 — собрать оба
        жёлудя, +1 — ответить без ошибок в воротах знаний.
      </p>
    </div>
  );
};
