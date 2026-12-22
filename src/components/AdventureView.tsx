import React, { useCallback, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronRight, Lock, Play, Sparkles, Star, Volume2 } from 'lucide-react';
import {
  ADVENTURE_CHAPTERS,
  ADVENTURE_LEVEL_COUNT,
  ADVENTURE_LEVELS,
  getChapterForLevel,
  getEffectiveAdventureCompletedLevels,
  highestUnlockedAdventureLevel,
  isAdventureLevelUnlocked,
} from '../engine/adventure';
import {
  getAdventureTotals,
  normalizeAdventureProgress,
  type LearnerState,
} from '../engine/mastery';
import { createAdventureLevelLayout } from '../engine/adventureSim';
import { getDueAdventureEcho, type AdventureReviewResult } from '../engine/adventureReview';
import { getLetterMasteryTotals } from '../engine/letterMastery';
import { scrollPageToTop } from '../utils/scroll';
import { playUiChime } from '../utils/speech';
import { StoryIllustration } from './StoryIllustration';
import { UmkaAvatar } from './UmkaAvatar';
import { AdventureRunnerView } from './adventure/AdventureRunnerView';
import { AdventureStoryModal } from './adventure/AdventureStoryModal';

interface AdventureViewProps {
  state: LearnerState;
  initialLevelNumber?: number | null;
  onCompleteLevel: (
    levelNumber: number,
    result: {
      stars: number;
      acorns: number;
      mistakes: number;
      review?: AdventureReviewResult;
    }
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
  const primerCompleted = state.primerCourse.completedLessonNumbers.filter(
    (n) => Number.isInteger(n) && n >= 1 && n <= ADVENTURE_LEVEL_COUNT
  );
  const effectiveCompleted = getEffectiveAdventureCompletedLevels(completed, primerCompleted);
  const totals = getAdventureTotals(progress);
  const highestUnlocked = highestUnlockedAdventureLevel(effectiveCompleted);
  const currentLevelNumber = progress.currentLevelNumber;
  const masteryTotals = getLetterMasteryTotals(state.letterMastery);
  const currentLevel = ADVENTURE_LEVELS.find((level) => level.levelNumber === currentLevelNumber) ?? ADVENTURE_LEVELS[0];
  const currentChapter = getChapterForLevel(currentLevelNumber);
  const allCompleted = totals.completed >= ADVENTURE_LEVEL_COUNT;

  const [playingLevel, setPlayingLevel] = useState<number | null>(() => {
    if (
      initialLevelNumber &&
      Number.isInteger(initialLevelNumber) &&
      isAdventureLevelUnlocked(effectiveCompleted, initialLevelNumber)
    ) {
      return initialLevelNumber;
    }
    return null;
  });
  const [runNonce, setRunNonce] = useState(0);
  const [storyOpen, setStoryOpen] = useState(false);
  const [focusChapterId, setFocusChapterId] = useState<number | null>(null);

  const openStory = useCallback((chapterId: number | null = null) => {
    playUiChime('tap');
    setFocusChapterId(chapterId);
    setStoryOpen(true);
  }, []);

  const startLevel = useCallback(
    (levelNumber: number) => {
      if (!isAdventureLevelUnlocked(effectiveCompleted, levelNumber)) return;
      playUiChime('tap');
      setPlayingLevel(levelNumber);
      setRunNonce((value) => value + 1);
      scrollPageToTop();
    },
    [completed, primerCompleted]
  );

  if (playingLevel !== null) {
    const nextAvailable =
      playingLevel < ADVENTURE_LEVEL_COUNT && isAdventureLevelUnlocked(effectiveCompleted, playingLevel + 1);
    const dueEchoEntries = getDueAdventureEcho(progress.echo, playingLevel);
    return (
      <AdventureRunnerView
        key={`${playingLevel}-${runNonce}`}
        levelNumber={playingLevel}
        soundEnabled={state.settings.soundEnabled}
        quietAnimations={state.settings.quietAnimations}
        hasNextLevel={nextAvailable}
        onCompleteLevel={onCompleteLevel}
        dueEchoEntries={dueEchoEntries}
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
          <div
            className="inline-flex items-center gap-2 rounded-2xl border border-[#DFC99B] bg-[#FDFBF6]/95 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-800"
            data-testid="adventure-letter-mastery"
          >
            <span aria-hidden>🔤</span>
            <span>
              Буквы: <span className="font-mono-num">{masteryTotals.mastered}</span> освоено ·{' '}
              <span className="font-mono-num">{masteryTotals.practiced + masteryTotals.learning}</span> в работе
            </span>
          </div>
        </div>
      </div>

      {/* Пролог */}
      <section className="hc-surface relative overflow-hidden rounded-3xl border-2 border-[#D4B47A] bg-gradient-to-br from-[#EAF7FF] via-[#FFF9EE] to-[#EAF9E4] p-5 sm:p-6 shadow-[0_14px_38px_rgba(88,63,28,0.12)]">
        <div
          className="pointer-events-none absolute -right-6 -bottom-8 hidden h-44 w-56 opacity-18 sm:block"
          aria-hidden
        >
          <StoryIllustration illustrationKey="forest" alt="" className="h-full w-full rounded-3xl" />
        </div>
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-3 py-0.5 text-xs font-extrabold text-emerald-900">
              <Sparkles className="h-3.5 w-3.5" />
              Приключение · Тропа Умки
            </div>
            <h1 className="font-display text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              Верни 6 талисманов и открой Книгу Сказок
            </h1>
            <p className="max-w-xl text-sm font-semibold leading-relaxed text-slate-700 sm:text-base">
              {allCompleted
                ? 'Тиша и Умка собрали все талисманы и разбудили Слоговой лес! Можно переигрывать любую поляну.'
                : `Умка летит впереди и даёт задания у ворот. Сейчас в главе ${currentChapter.id}: ${currentChapter.storyGoal.toLowerCase()}.`}
            </p>
            <div
              className="flex flex-wrap items-center gap-1.5 pt-0.5"
              aria-label="Собранные талисманы глав"
              data-testid="adventure-relic-strip"
            >
              {ADVENTURE_CHAPTERS.map((chapter) => {
                const earned = chapter.levelNumbers.every((n) => completed.includes(n));
                const isActive = !allCompleted && chapter.id === currentChapter.id;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => openStory(chapter.id)}
                    title={`Глава ${chapter.id}: ${chapter.storyRewardTitle}${earned ? ' (получено)' : ''} — открыть историю`}
                    aria-label={`История талисмана: ${chapter.storyRewardTitle}`}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition-colors hover:border-sky-400 cursor-pointer ${
                      earned
                        ? 'border-amber-400 bg-amber-100 text-amber-950 shadow-xs'
                        : isActive
                          ? 'border-sky-300 bg-sky-50 text-sky-900'
                          : 'border-slate-200 bg-white/70 text-slate-500'
                    }`}
                  >
                    <span className={earned || isActive ? '' : 'grayscale opacity-60'} aria-hidden>
                      {chapter.storyRewardEmoji}
                    </span>
                    <span className="hidden sm:inline">{chapter.id}</span>
                  </button>
                );
              })}
              <button
                type="button"
                data-testid="adventure-open-story"
                onClick={() => openStory(null)}
                className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#DFC99B] bg-white/95 px-3 py-1 text-xs font-extrabold text-amber-900 hover:border-sky-400 hover:text-sky-900 cursor-pointer shadow-xs"
              >
                <BookOpen className="h-3.5 w-3.5" />
                История талисманов
              </button>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-stretch gap-2.5 sm:items-end">
            <div className="hidden items-center justify-center gap-2.5 sm:flex" aria-hidden>
              <StoryIllustration
                illustrationKey="fox"
                alt="Лисёнок Тиша"
                className="h-16 w-16 rounded-2xl border-2 border-amber-300 shadow-sm"
              />
              <UmkaAvatar size="md" />
            </div>
            <button
              type="button"
              data-testid="adventure-play-next"
              onClick={() => startLevel(currentLevelNumber)}
              className="btn-toy inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-6 py-2.5 font-display text-base font-extrabold text-white hover:bg-sky-600 cursor-pointer whitespace-nowrap"
            >
              <Play className="h-5 w-5 fill-current" />
              {allCompleted ? `Играть поляну ${ADVENTURE_LEVEL_COUNT}` : `Играть поляну ${currentLevelNumber}`}
            </button>
            <span className="text-center text-[11px] font-bold text-slate-600 sm:text-right">
              {allCompleted
                ? 'Все поляны пройдены! Можно переигрывать любую и добирать звёзды.'
                : `Сейчас: ${currentLevel.title}`}
            </span>
          </div>
        </div>
      </section>

      {/* Тропа по главам: 1–8 (первые слова) и 9–15 (У, И, Т, Н, К, С) */}
      <div className="space-y-6" data-testid="adventure-trail">
        {ADVENTURE_CHAPTERS.map((chapter) => {
          const chapterLevels = ADVENTURE_LEVELS.filter((lvl) => chapter.levelNumbers.includes(lvl.levelNumber));
          const chapterDone = chapterLevels.filter((lvl) => completed.includes(lvl.levelNumber)).length;
          const chapterCompleted = chapterDone === chapterLevels.length;
          return (
            <section key={chapter.id} className="space-y-3" data-testid={`adventure-chapter-${chapter.id}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFC99B]/80 bg-[#FDFBF6]/92 px-4 py-2.5 shadow-sm backdrop-blur-sm">
                <div className="min-w-0">
                  <h2 className="font-display text-lg sm:text-xl font-black text-slate-900">{chapter.title}</h2>
                  <p className="text-xs font-semibold text-slate-600">{chapter.subtitle}</p>
                  <p className="mt-0.5 text-xs font-extrabold text-amber-800">
                    {chapter.storyRewardEmoji} Цель: {chapter.storyGoal}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openStory(chapter.id)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold hover:border-sky-400 cursor-pointer ${
                      chapterCompleted
                        ? 'border-amber-400 bg-amber-100 text-amber-950'
                        : 'border-amber-200 bg-amber-50/80 text-amber-900'
                    }`}
                  >
                    <span aria-hidden>{chapter.storyRewardEmoji}</span>
                    {chapterCompleted ? `Получено: ${chapter.storyRewardTitle}` : chapter.storyRewardTitle}
                  </button>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#DFC99B] bg-white px-3 py-1 text-xs font-extrabold text-slate-700">
                    Пройдено: <span className="font-mono-num">{chapterDone}</span> из {chapterLevels.length}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {chapterLevels.map((level) => {
                  const unlocked = level.levelNumber <= highestUnlocked || completed.includes(level.levelNumber);
                  const isCompleted = completed.includes(level.levelNumber);
                  const isCurrent = unlocked && !isCompleted && level.levelNumber === highestUnlocked;
                  const openedByPrimer =
                    unlocked &&
                    !isCompleted &&
                    primerCompleted.includes(level.levelNumber) &&
                    !completed.includes(level.levelNumber);
                  const stars = progress.starsByLevel[level.levelNumber] ?? 0;
                  const acorns = progress.acornsByLevel[level.levelNumber] ?? 0;
                  const totalAcorns = createAdventureLevelLayout(level.levelNumber).totalAcorns;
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
                            {level.letter ??
                              (level.levelNumber === 1 ? (
                                <Volume2 className="h-5 w-5 text-sky-700" />
                              ) : (
                                <Sparkles className="h-5 w-5 text-emerald-600" />
                              ))}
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
                        {openedByPrimer && (
                          <div
                            className="mt-1 inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800"
                            data-testid={`adventure-primer-link-${level.levelNumber}`}
                          >
                            ✓ урок Букваря пройден
                          </div>
                        )}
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
                            🌰 {acorns}/{totalAcorns} · ещё раз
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
            </section>
          );
        })}
      </div>

      <p className="text-center text-xs font-semibold text-slate-500">
        Буквы идут в порядке «Букваря». 1 звезда — пройти поляну, +1 — собрать все жёлуди, +1 — открыть ворота без ошибок.
      </p>

      {storyOpen && (
        <AdventureStoryModal
          completedLevels={completed}
          activeChapterId={currentChapter.id}
          currentLevelNumber={currentLevelNumber}
          soundEnabled={state.settings.soundEnabled}
          focusChapterId={focusChapterId}
          onClose={() => setStoryOpen(false)}
          onStartCurrentLevel={() => startLevel(currentLevelNumber)}
        />
      )}
    </div>
  );
};
