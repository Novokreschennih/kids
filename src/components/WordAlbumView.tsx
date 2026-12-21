import React, { useEffect, useState } from 'react';
import { Volume2, Lock, CheckCircle2, ArrowRight, Sparkles, Star, Compass, Trees, Crown } from 'lucide-react';
import { getAdventureBadges, type AdventureBadgeId } from '../engine/adventure';
import { WORDS } from '../engine/curriculum';
import { getCompanionChapters } from '../engine/gamification';
import { LearnerState, normalizeAdventureProgress } from '../engine/mastery';
import { ConfettiBurst } from './ConfettiBurst';
import { StoryIllustration } from './StoryIllustration';
import { isAudioInitialized, playUiChime, speakRussian } from '../utils/speech';

interface WordAlbumViewProps {
  state: LearnerState;
  onGoToWords: () => void;
  onGoToAdventure?: () => void;
}

const BADGE_ICONS: Record<AdventureBadgeId, React.ComponentType<{ className?: string }>> = {
  first_glade: Compass,
  forest_explorer: Trees,
  acorn_collector: Sparkles,
  trail_hero: Crown,
};

export const WordAlbumView: React.FC<WordAlbumViewProps> = ({
  state,
  onGoToWords,
  onGoToAdventure,
}) => {
  const chapters = getCompanionChapters(state);
  const adventureBadges = getAdventureBadges(normalizeAdventureProgress(state.adventure));
  const allWordsUnlocked =
    WORDS.length > 0 && WORDS.every((word) => state.unlockedWords.includes(word.word));
  const [showConfetti, setShowConfetti] = useState(allWordsUnlocked);
  const [sparklingWordId, setSparklingWordId] = useState<string | null>(null);

  useEffect(() => {
    if (allWordsUnlocked) {
      setShowConfetti(true);
      if (isAudioInitialized()) {
        playUiChime('celebrate');
      }
    }
  }, [allWordsUnlocked, state.settings.soundEnabled]);

  const handlePlayWord = (wordId: string, word: string) => {
    setSparklingWordId(wordId);
    speakRussian(word.toLowerCase(), state.settings.soundEnabled, 0.85, 'word');
    setTimeout(() => {
      setSparklingWordId((curr) => (curr === wordId ? null : curr));
    }, 1100);
  };

  return (
    <div className="space-y-8" data-testid="word-album-view">
      <ConfettiBurst active={showConfetti} onComplete={() => setShowConfetti(false)} />

      <div className="hc-surface rounded-3xl border-2 border-[#D4B47A] bg-gradient-to-b from-[#FFFDF9]/95 via-[#FDFBF6]/95 to-[#FBF5E6]/95 p-4 sm:p-6 shadow-[0_14px_36px_rgba(88,63,28,0.12)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span
            aria-hidden="true"
            className="inline-flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-100 to-amber-200 text-amber-600 shadow-xs"
          >
            <Star className="w-6 h-6 sm:w-7 sm:h-7 fill-amber-400 text-amber-500" />
          </span>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-black text-slate-900">
              Альбом «Я прочитал сам!»
            </h1>
            <div className="mt-1 inline-flex items-center gap-1.5 font-mono-num text-xs sm:text-sm font-extrabold text-amber-800">
              <span>
                Открыто: {state.unlockedWords.length} / {WORDS.length}
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onGoToWords}
          className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl bg-sky-500 text-white font-display font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
        >
          Читать слова
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {allWordsUnlocked && (
        <div
          role="status"
          data-testid="album-full-celebration"
          className="animate-card-pop rounded-3xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 to-[#FFF8EB] px-5 py-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm font-bold text-emerald-950">
            <Sparkles className="w-5 h-5 text-amber-500 shrink-0 animate-star-twinkle" />
            <span>Праздничный салют! Все {WORDS.length} слов собраны в твой альбом открытий!</span>
          </div>
        </div>
      )}

      {/* Illustrated Words Collection (Sticker Book) */}
      <section className="space-y-4">
        <h2 className="font-display text-xl sm:text-2xl font-black text-slate-900">
          Наклейки-слова
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {WORDS.map((word) => {
            const unlocked = state.unlockedWords.includes(word.word);
            const isSparkling = sparklingWordId === word.id;
            return (
              <div
                key={word.id}
                className={`hc-surface relative rounded-3xl border-2 p-4 transition-transform duration-200 ${
                  unlocked
                    ? 'animate-card-pop bg-gradient-to-b from-[#FFF8EB] via-[#FDFBF6] to-white border-[#D4B47A] shadow-[0_10px_28px_rgba(88,63,28,0.11)] hover:-translate-y-1 hover:-rotate-1'
                    : 'bg-[#FDFBF6]/75 border-dashed border-[#D5BC8E] opacity-85'
                }`}
              >
                {unlocked && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-3 right-3 z-10 text-amber-500 ${
                      isSparkling ? 'animate-star-twinkle scale-125' : ''
                    }`}
                  >
                    <Star className="w-5 h-5 fill-amber-400" />
                  </span>
                )}

                <StoryIllustration
                  illustrationKey={word.illustrationKey}
                  imageSrc={word.imageSrc}
                  alt={word.word}
                  className={`w-full h-36 sm:h-40 mb-3 rounded-2xl ${unlocked ? '' : 'grayscale opacity-45'}`}
                />
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-2xl font-black text-slate-900">
                      {unlocked ? word.word : '· · · ·'}
                    </div>
                    <div className="text-xs font-medium text-slate-600 mt-0.5">{word.meaningHint}</div>
                  </div>
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => handlePlayWord(word.id, word.word)}
                      aria-label={`Озвучить слово ${word.word}`}
                      className="btn-toy inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500 text-white border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  ) : (
                    <span
                      className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EFE2C6]/60 text-[#9B855B] shrink-0"
                      aria-label="Слово ещё закрыто"
                    >
                      <Lock className="w-4 h-4" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Adventure Trail Badges */}
      <section className="space-y-4" data-testid="album-adventure-badges">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl sm:text-2xl font-black text-slate-900">
            Значки «Тропы Умки»
          </h2>
          {onGoToAdventure && (
            <button
              type="button"
              onClick={onGoToAdventure}
              className="btn-toy inline-flex min-h-10 items-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6] px-4 py-1.5 text-xs sm:text-sm font-extrabold text-slate-800 hover:border-sky-400 cursor-pointer"
            >
              К приключению
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {adventureBadges.map((badge) => {
            const Icon = BADGE_ICONS[badge.id];
            const pct = Math.round((badge.current / badge.target) * 100);
            return (
              <div
                key={badge.id}
                data-testid={`adventure-badge-${badge.id}`}
                data-unlocked={badge.unlocked ? 'true' : 'false'}
                className={`hc-surface flex flex-col gap-2.5 rounded-3xl border-2 p-4 ${
                  badge.unlocked
                    ? 'bg-gradient-to-br from-[#FFF9EA] via-[#FDFBF6] to-[#EAF9E4] border-amber-300 shadow-[0_10px_24px_rgba(88,63,28,0.1)]'
                    : 'bg-[#FDFBF6]/75 border-dashed border-[#D5BC8E] opacity-85'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 ${
                      badge.unlocked
                        ? 'border-amber-300 bg-amber-100 text-amber-700'
                        : 'border-slate-200 bg-slate-100 text-slate-400'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  {badge.unlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-900">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Есть
                    </span>
                  ) : (
                    <span className="font-mono-num text-xs font-extrabold text-slate-500">
                      {badge.current}/{badge.target}
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="font-display text-base font-black text-slate-900">{badge.title}</h3>
                  <p className="mt-0.5 text-xs font-semibold text-slate-600">{badge.description}</p>
                </div>
                <div className="mt-auto h-2 w-full overflow-hidden rounded-full bg-[#EFE2C6]/70">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      badge.unlocked ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Companion Story Chapters */}
      <section className="space-y-4">
        <h2 className="font-display text-xl sm:text-2xl font-black text-slate-900">История совёнка Умки</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {chapters.map((ch) => (
            <div
              key={ch.id}
              className={`hc-surface rounded-3xl border-2 p-4 sm:p-5 flex items-start gap-3.5 ${
                ch.unlocked
                  ? 'bg-gradient-to-br from-[#FFF8EB] via-[#FDFBF6] to-[#F3FAF6] border-[#DFC99B] shadow-sm'
                  : 'bg-[#FDFBF6]/60 border-dashed border-[#D5BC8E] opacity-75'
              }`}
            >
              <div
                className={`h-11 w-11 shrink-0 rounded-2xl border-2 flex items-center justify-center font-display text-lg font-black ${
                  ch.unlocked
                    ? 'border-amber-300 bg-amber-100 text-amber-900'
                    : 'border-[#D5BC8E] bg-[#EFE2C6]/60 text-[#8B734B]'
                }`}
                aria-hidden="true"
              >
                {ch.chapterNumber}
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-500">
                  <span>Глава {ch.chapterNumber}</span>
                  {ch.unlocked ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      Открыта
                    </span>
                  ) : (
                    <span>Нужно слов: {ch.requiredWords}</span>
                  )}
                </div>
                <h3 className="font-display text-lg font-extrabold text-slate-900">{ch.title}</h3>
                <p className="text-sm text-slate-600">{ch.storyLine}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
