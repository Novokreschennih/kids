import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Play, Square, Volume2, X } from 'lucide-react';
import {
  ADVENTURE_CHAPTERS,
  ADVENTURE_STORY_INTRO,
  getAdventureChapterCompleteText,
  getAdventureChapterStoryText,
  getAdventureStoryIntroText,
} from '../../engine/adventure';
import {
  getLocalSpeechClipPath,
  playLocalSpeechSequence,
  stopActiveSpeech,
  subscribeSpeechStatus,
} from '../../utils/speech';
import { StoryIllustration } from '../StoryIllustration';
import { UmkaAvatar } from '../UmkaAvatar';

interface AdventureStoryModalProps {
  completedLevels: readonly number[];
  activeChapterId: number;
  currentLevelNumber: number;
  soundEnabled: boolean;
  focusChapterId?: number | null;
  onClose: () => void;
  onStartCurrentLevel: () => void;
}

export const AdventureStoryModal: React.FC<AdventureStoryModalProps> = ({
  completedLevels,
  activeChapterId,
  currentLevelNumber,
  soundEnabled,
  focusChapterId = null,
  onClose,
  onStartCurrentLevel,
}) => {
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const speakingKeyRef = useRef<string | null>(null);
  const chapterRefs = useRef<Record<number, HTMLElement | null>>({});

  useEffect(() => {
    const unsub = subscribeSpeechStatus((text) => {
      if (!text) {
        speakingKeyRef.current = null;
        setSpeakingKey(null);
      }
    });
    return () => {
      unsub();
      speakingKeyRef.current = null;
      stopActiveSpeech();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopActiveSpeech();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!focusChapterId) return;
    const el = chapterRefs.current[focusChapterId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusChapterId]);

  const toggleSpeak = (key: string, texts: string[]) => {
    if (!soundEnabled) return;
    if (speakingKeyRef.current === key) {
      stopActiveSpeech();
      speakingKeyRef.current = null;
      setSpeakingKey(null);
      return;
    }
    const paths = texts
      .map((text) => getLocalSpeechClipPath(text, 'sentence'))
      .filter((path): path is string => Boolean(path));
    if (paths.length === 0) return;
    speakingKeyRef.current = key;
    setSpeakingKey(key);
    void playLocalSpeechSequence(paths, true);
  };

  const allStoryTexts = [
    getAdventureStoryIntroText(),
    ...ADVENTURE_CHAPTERS.flatMap((chapter) => {
      const earned = chapter.levelNumbers.every((n) => completedLevels.includes(n));
      return earned
        ? [getAdventureChapterStoryText(chapter.id), getAdventureChapterCompleteText(chapter.id)]
        : [getAdventureChapterStoryText(chapter.id)];
    }),
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-5 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="adventure-story-title"
      data-testid="adventure-story-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopActiveSpeech();
          onClose();
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-2 border-[#D4B47A] bg-[#FFFDF6] shadow-[0_24px_60px_rgba(40,28,12,0.35)]">
        {/* Шапка книги */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E7D5AE] bg-gradient-to-r from-[#EAF7FF] via-[#FFF9EE] to-[#EAF9E4] px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300 bg-white text-amber-700 shadow-xs">
              <BookOpen className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="adventure-story-title"
                className="font-display text-base font-black leading-tight text-slate-900 sm:text-2xl"
              >
                {ADVENTURE_STORY_INTRO.title}
              </h2>
              <p className="text-[11px] font-semibold leading-snug text-slate-600 sm:text-xs">
                {ADVENTURE_STORY_INTRO.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Закрыть историю"
            data-testid="adventure-story-close"
            onClick={() => {
              stopActiveSpeech();
              onClose();
            }}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#DFC99B] bg-white text-slate-700 hover:border-sky-400 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Прокручиваемое содержание сказки */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Пролог */}
          <section className="rounded-3xl border-2 border-[#E3C995] bg-gradient-to-br from-[#FFF9EE] to-[#F3FAED] p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-center gap-2.5 shrink-0">
                <StoryIllustration
                  illustrationKey="fox"
                  alt="Лисёнок Тиша"
                  className="h-12 w-12 rounded-2xl border-2 border-amber-300 shadow-xs"
                />
                <UmkaAvatar
                  size="sm"
                  speaking={speakingKey === 'all' || speakingKey === 'intro'}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="adventure-story-listen-all"
                  disabled={!soundEnabled}
                  onClick={() => toggleSpeak('all', allStoryTexts)}
                  className="btn-toy inline-flex min-h-10 items-center gap-1.5 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-4 py-1.5 text-xs font-extrabold text-white hover:bg-sky-600 disabled:opacity-50 cursor-pointer"
                >
                  {speakingKey === 'all' ? (
                    <>
                      <Square className="h-3.5 w-3.5 fill-current" />
                      Остановить
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4" />
                      Послушать всю историю
                    </>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="adventure-story-listen-intro"
                  disabled={!soundEnabled}
                  onClick={() => toggleSpeak('intro', [getAdventureStoryIntroText()])}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-2xl border-2 border-[#DFC99B] bg-white px-3.5 py-1.5 text-xs font-extrabold text-slate-800 hover:border-sky-400 disabled:opacity-50 cursor-pointer"
                >
                  {speakingKey === 'intro' ? (
                    <>
                      <Square className="h-3 w-3 fill-current" />
                      Стоп
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-sky-700" />
                      Начало
                    </>
                  )}
                </button>
              </div>
            </div>
            <div className="mt-3 space-y-2 text-sm font-semibold leading-relaxed text-slate-800 sm:text-[15px]">
              {ADVENTURE_STORY_INTRO.paragraphs.map((line, index) => (
                <p key={index}>{line}</p>
              ))}
            </div>
            {!soundEnabled && (
              <p className="mt-2 text-xs font-bold text-amber-800">
                Озвучка выключена в настройках кабинета родителя.
              </p>
            )}
          </section>

          {/* 6 глав талисманов */}
          <div className="space-y-2.5">
            {ADVENTURE_CHAPTERS.map((chapter) => {
              const earned = chapter.levelNumbers.every((n) => completedLevels.includes(n));
              const isCurrent = chapter.id === activeChapterId && !earned;
              const isFocused = chapter.id === focusChapterId;
              const key = `chapter-${chapter.id}`;
              const isPlaying = speakingKey === key;
              return (
                <article
                  key={chapter.id}
                  ref={(node) => {
                    chapterRefs.current[chapter.id] = node;
                  }}
                  data-testid={`adventure-story-chapter-${chapter.id}`}
                  className={`rounded-2xl border-2 p-3.5 sm:p-4 transition-colors ${
                    earned
                      ? 'border-amber-300 bg-amber-50/75'
                      : isFocused || isCurrent
                        ? 'border-sky-300 bg-sky-50/60'
                        : 'border-[#E7D5AE] bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border text-xl ${
                          earned
                            ? 'border-amber-400 bg-amber-100'
                            : isCurrent
                              ? 'border-sky-300 bg-white'
                              : 'border-slate-200 bg-slate-50 grayscale opacity-70'
                        }`}
                        aria-hidden
                      >
                        {chapter.storyRewardEmoji}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-display text-sm font-black text-slate-900 sm:text-base">
                            {chapter.id}. {chapter.storyRewardTitle}
                          </h3>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
                              earned
                                ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
                                : isCurrent
                                  ? 'border-sky-300 bg-sky-100 text-sky-900'
                                  : 'border-slate-200 bg-slate-100 text-slate-500'
                            }`}
                          >
                            {earned ? 'Получен' : isCurrent ? 'Сейчас' : 'Впереди'}
                          </span>
                        </div>
                        <p className="text-[11px] font-bold text-slate-500">{chapter.title}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`adventure-story-listen-ch-${chapter.id}`}
                      disabled={!soundEnabled}
                      onClick={() =>
                        toggleSpeak(
                          key,
                          earned
                            ? [
                                getAdventureChapterStoryText(chapter.id),
                                getAdventureChapterCompleteText(chapter.id),
                              ]
                            : [getAdventureChapterStoryText(chapter.id)]
                        )
                      }
                      aria-label={
                        isPlaying
                          ? `Остановить главу ${chapter.id}`
                          : `Послушать главу ${chapter.id}: ${chapter.storyRewardTitle}`
                      }
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border-2 border-sky-200 bg-sky-50 px-3 text-xs font-extrabold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
                    >
                      {isPlaying ? (
                        <>
                          <Square className="h-3 w-3 fill-current" />
                          Стоп
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          Слушать
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-2 text-xs font-semibold leading-relaxed text-slate-700 sm:text-sm">
                    {chapter.storyParagraph}
                  </p>
                  {earned && (
                    <p className="mt-1.5 text-xs font-extrabold text-emerald-800">
                      {chapter.storyCompleteText}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </div>

        {/* Подвал */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7D5AE] bg-[#FFF9EE] px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => {
              stopActiveSpeech();
              onClose();
            }}
            className="btn-toy inline-flex min-h-10 items-center justify-center rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-white px-4 py-1.5 text-sm font-extrabold text-slate-800 hover:border-sky-400 cursor-pointer"
          >
            Закрыть
          </button>
          <button
            type="button"
            onClick={() => {
              stopActiveSpeech();
              onClose();
              onStartCurrentLevel();
            }}
            className="btn-toy inline-flex min-h-10 items-center justify-center gap-1.5 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 py-1.5 font-display text-sm font-extrabold text-white hover:bg-sky-600 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            К поляне {currentLevelNumber}
          </button>
        </div>
      </div>
    </div>
  );
};
