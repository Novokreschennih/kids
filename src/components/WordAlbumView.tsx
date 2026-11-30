import React, { useEffect, useState } from 'react';
import { Volume2, Lock, CheckCircle2, ArrowRight, Sparkles } from 'lucide-react';
import { WORDS } from '../engine/curriculum';
import { getCompanionChapters } from '../engine/gamification';
import { LearnerState } from '../engine/mastery';
import { ConfettiBurst } from './ConfettiBurst';
import { StoryIllustration } from './StoryIllustration';
import { isAudioInitialized, playSoftChime, speakRussian } from '../utils/speech';

interface WordAlbumViewProps {
  state: LearnerState;
  onGoToWords: () => void;
}

export const WordAlbumView: React.FC<WordAlbumViewProps> = ({ state, onGoToWords }) => {
  const chapters = getCompanionChapters(state);
  const allWordsUnlocked =
    WORDS.length > 0 && WORDS.every((word) => state.unlockedWords.includes(word.word));
  const [showConfetti, setShowConfetti] = useState(allWordsUnlocked);

  useEffect(() => {
    if (allWordsUnlocked) {
      setShowConfetti(true);
      if (isAudioInitialized()) {
        playSoftChime('celebrate', state.settings.soundEnabled);
      }
    }
  }, [allWordsUnlocked, state.settings.soundEnabled]);

  return (
    <div className="space-y-10" data-testid="word-album-view">
      <ConfettiBurst active={showConfetti} onComplete={() => setShowConfetti(false)} />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="text-sm text-slate-500">Внутренняя мотивация без монет и штрафов</div>
          <h1 className="font-display text-3xl font-bold text-slate-900 mt-1">
            Альбом «Я прочитал сам!»
          </h1>
        </div>
        <button
          type="button"
          onClick={onGoToWords}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 text-white font-semibold hover:bg-sky-700 transition-colors cursor-pointer"
        >
          Читать новые слова
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {allWordsUnlocked && (
        <div
          role="status"
          data-testid="album-full-celebration"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm font-semibold text-emerald-950">
            <Sparkles className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>Праздничный салют! Все {WORDS.length} слов собраны в твой альбом открытий!</span>
          </div>
        </div>
      )}

      {/* Illustrated Words Collection */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">
          Собранные слова ({state.unlockedWords.length} из {WORDS.length})
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {WORDS.map((word) => {
            const unlocked = state.unlockedWords.includes(word.word);
            return (
              <div
                key={word.id}
                className={`hc-surface rounded-2xl border p-4 transition-colors ${
                  unlocked ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-200/70 opacity-75'
                }`}
              >
                <StoryIllustration
                  illustrationKey={word.illustrationKey}
                  imageSrc={word.imageSrc}
                  alt={word.word}
                  className={`w-full h-40 mb-3 ${unlocked ? '' : 'grayscale opacity-50'}`}
                />
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xl font-extrabold text-slate-900">
                      {unlocked ? word.word : '· · · ·'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{word.meaningHint}</div>
                  </div>
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => speakRussian(word.word.toLowerCase(), state.settings.soundEnabled, 0.85)}
                      aria-label={`Озвучить слово ${word.word}`}
                      className="p-2.5 rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  ) : (
                    <span className="p-2.5 rounded-xl bg-slate-100 text-slate-400" aria-label="Слово ещё закрыто">
                      <Lock className="w-4 h-4" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Companion Story Chapters */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">История совёнка Умки</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {chapters.map((ch) => (
            <div
              key={ch.id}
              className={`hc-surface rounded-2xl border p-5 space-y-2 ${
                ch.unlocked ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-200 opacity-70'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Глава {ch.chapterNumber}</span>
                {ch.unlocked ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Открыта
                  </span>
                ) : (
                  <span>Откроется при {ch.requiredWords} словах</span>
                )}
              </div>
              <h3 className="text-lg font-bold text-slate-900">{ch.title}</h3>
              <p className="text-sm text-slate-600">{ch.storyLine}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
