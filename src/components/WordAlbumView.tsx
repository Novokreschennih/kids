import React, { useEffect, useState } from 'react';
import { Volume2, Lock, CheckCircle2, ArrowRight, Sparkles, Star } from 'lucide-react';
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
  const [sparklingWordId, setSparklingWordId] = useState<string | null>(null);

  useEffect(() => {
    if (allWordsUnlocked) {
      setShowConfetti(true);
      if (isAudioInitialized()) {
        playSoftChime('celebrate', state.settings.soundEnabled);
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
    <div className="space-y-10" data-testid="word-album-view">
      <ConfettiBurst active={showConfetti} onComplete={() => setShowConfetti(false)} />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-amber-200/80 pb-5">
        <div>
          <div className="text-sm font-semibold text-amber-800">Книга наклеек и открытий · Без монет и штрафов</div>
          <h1 className="font-display text-3xl sm:text-4xl font-black text-slate-900 mt-1">
            Альбом «Я прочитал сам!»
          </h1>
        </div>
        <button
          type="button"
          onClick={onGoToWords}
          className="btn-toy inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-sky-500 text-white font-display font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
        >
          Читать новые слова
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {allWordsUnlocked && (
        <div
          role="status"
          data-testid="album-full-celebration"
          className="animate-card-pop rounded-3xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 to-amber-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm font-bold text-emerald-950">
            <Sparkles className="w-5 h-5 text-amber-500 shrink-0 animate-star-twinkle" />
            <span>Праздничный салют! Все {WORDS.length} слов собраны в твой альбом открытий!</span>
          </div>
        </div>
      )}

      {/* Illustrated Words Collection (Sticker Book) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-black text-slate-900">
            Собранные наклейки-слова ({state.unlockedWords.length} из {WORDS.length})
          </h2>
          <span className="text-xs font-semibold text-slate-500">Нажми на звук, чтобы прослушать слово</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {WORDS.map((word) => {
            const unlocked = state.unlockedWords.includes(word.word);
            const isSparkling = sparklingWordId === word.id;
            return (
              <div
                key={word.id}
                className={`hc-surface relative rounded-3xl border-2 p-4 transition-transform duration-200 ${
                  unlocked
                    ? 'animate-card-pop bg-gradient-to-b from-amber-50/70 via-white to-white border-amber-300 shadow-sm hover:-translate-y-1 hover:-rotate-1'
                    : 'bg-white/60 border-dashed border-slate-300 opacity-80'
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
                  className={`w-full h-40 mb-3 rounded-2xl ${unlocked ? '' : 'grayscale opacity-45'}`}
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
                      className="btn-toy p-3 rounded-2xl bg-sky-500 text-white border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  ) : (
                    <span className="p-2.5 rounded-2xl bg-slate-100 text-slate-400" aria-label="Слово ещё закрыто">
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
        <h2 className="font-display text-2xl font-black text-slate-900">История совёнка Умки</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {chapters.map((ch) => (
            <div
              key={ch.id}
              className={`hc-surface rounded-3xl border-2 p-5 space-y-2 ${
                ch.unlocked
                  ? 'bg-gradient-to-br from-sky-50/70 via-white to-amber-50/40 border-sky-200'
                  : 'bg-white/60 border-dashed border-slate-300 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Глава {ch.chapterNumber}</span>
                {ch.unlocked ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    Открыта
                  </span>
                ) : (
                  <span>Откроется при {ch.requiredWords} словах</span>
                )}
              </div>
              <h3 className="font-display text-lg font-extrabold text-slate-900">{ch.title}</h3>
              <p className="text-sm text-slate-600">{ch.storyLine}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
