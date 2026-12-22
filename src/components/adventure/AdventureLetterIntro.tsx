import React, { useCallback, useEffect, useRef } from 'react';
import { Play, RotateCcw, Volume2 } from 'lucide-react';
import type { LetterIntroContent } from '../../engine/letterIntros';
import type { GladeMissionContent } from '../../engine/gladeMissions';
import {
  getLocalSpeechClipPath,
  playLocalSpeechSequence,
  stopActiveSpeech,
} from '../../utils/speech';
import { StoryIllustration } from '../StoryIllustration';
import { UmkaAvatar } from '../UmkaAvatar';

interface AdventureLetterIntroProps {
  intro: LetterIntroContent;
  mission: GladeMissionContent;
  isSpeaking: boolean;
  soundEnabled: boolean;
  onStart: () => void;
}

const LETTER_TONE: Record<
  NonNullable<LetterIntroContent['letterKind']>,
  { card: string; text: string; badge: string }
> = {
  vowel: {
    card: 'border-rose-300 bg-rose-50 text-rose-600',
    text: 'text-rose-700',
    badge: 'border-rose-300 bg-rose-100 text-rose-800',
  },
  consonant: {
    card: 'border-sky-300 bg-sky-50 text-sky-700',
    text: 'text-sky-800',
    badge: 'border-sky-300 bg-sky-100 text-sky-800',
  },
  sign: {
    card: 'border-amber-300 bg-amber-50 text-amber-800',
    text: 'text-amber-800',
    badge: 'border-amber-300 bg-amber-100 text-amber-900',
  },
};

export const AdventureLetterIntro: React.FC<AdventureLetterIntroProps> = ({
  intro,
  mission,
  isSpeaking,
  soundEnabled,
  onStart,
}) => {
  const autoPlayedRef = useRef(false);

  const playClipPaths = useCallback(
    (paths: Array<string | null | undefined>) => {
      if (!soundEnabled) return;
      const valid = paths.filter((path): path is string => Boolean(path));
      if (valid.length > 0) {
        void playLocalSpeechSequence(valid, true);
      }
    },
    [soundEnabled]
  );

  const playIntro = useCallback(() => {
    playClipPaths([
      getLocalSpeechClipPath(intro.spokenText, 'sentence'),
      getLocalSpeechClipPath(mission.spokenText, 'sentence'),
    ]);
  }, [intro.spokenText, mission.spokenText, playClipPaths]);

  const playSound = useCallback(() => {
    if (!intro.soundCue) return;
    playClipPaths([getLocalSpeechClipPath(intro.soundCue, 'phoneme')]);
  }, [intro.soundCue, playClipPaths]);

  const playExampleWord = useCallback(() => {
    if (!intro.exampleWord) return;
    playClipPaths([getLocalSpeechClipPath(intro.exampleWord, 'word')]);
  }, [intro.exampleWord, playClipPaths]);

  useEffect(() => {
    if (autoPlayedRef.current) return;
    autoPlayedRef.current = true;
    playIntro();
    return () => {
      stopActiveSpeech();
    };
  }, [playIntro]);

  const tone = intro.letterKind ? LETTER_TONE[intro.letterKind] : null;
  const shownReviewLetters = intro.reviewLetters.slice(0, 16);
  const hiddenReviewLetters = Math.max(0, intro.reviewLetters.length - shownReviewLetters.length);

  const handleStart = () => {
    stopActiveSpeech();
    onStart();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-3 backdrop-blur-[2px]"
      data-testid="adventure-letter-intro"
      role="dialog"
      aria-modal="true"
      aria-label={`Знакомство с буквой: ${intro.title}`}
    >
      <div className="my-auto w-full max-w-2xl rounded-3xl border-2 border-[#D4B47A] bg-gradient-to-br from-[#FFF9EE] via-[#FFFDF6] to-[#EEF8E7] p-4 shadow-2xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
            <span aria-hidden>✦</span>
            {intro.kind === 'letter'
              ? `Знакомство с буквой · ${intro.kindLabel}`
              : intro.kind === 'review'
                ? 'Перед поляной · Повторение'
                : 'Перед поляной · Подготовка'}
          </span>
          <span className="text-[11px] font-bold text-slate-500">Поляна {intro.levelNumber} из 40</span>
        </div>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
          {intro.letter && tone ? (
            <div
              className={`mx-auto flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-[2rem] border-4 shadow-sm sm:mx-0 sm:h-36 sm:w-36 ${tone.card}`}
              data-testid="adventure-letter-intro-letter"
            >
              <span className="font-display text-6xl font-black leading-none sm:text-8xl">
                {intro.letter}
              </span>
              <span className="mt-1 font-display text-lg font-black opacity-70 sm:text-xl">
                {intro.letter.toLowerCase()}
              </span>
            </div>
          ) : (
            <div className="mx-auto flex h-24 w-24 shrink-0 items-center justify-center rounded-[2rem] border-4 border-amber-300 bg-amber-50 text-5xl shadow-sm sm:mx-0 sm:h-32 sm:w-32 sm:text-6xl">
              {intro.kind === 'prep' ? '🌲' : '📖'}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <UmkaAvatar size="sm" speaking={isSpeaking} />
              <div className="min-w-0">
                <h3 className="font-display text-xl font-black leading-tight text-slate-900 sm:text-2xl">
                  {intro.title}
                </h3>
                <p className="text-xs font-bold text-slate-600 sm:text-sm">{intro.subtitle}</p>
              </div>
            </div>

            <p className="text-sm font-semibold leading-snug text-slate-800">{intro.soundHint}</p>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs font-semibold leading-snug text-amber-950 sm:text-sm">
              <span className="mr-1" aria-hidden>
                ✨
              </span>
              {intro.fact}
            </div>

            <div
              className="grid gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs font-semibold leading-snug text-slate-800 sm:grid-cols-2"
              data-testid="adventure-glade-mission"
            >
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                  Зачем идём
                </div>
                <p>{mission.mission}</p>
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                  Что будет в конце
                </div>
                <p>{mission.reward}</p>
              </div>
            </div>

            <p className="rounded-2xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs font-semibold leading-snug text-sky-950">
              <span className="mr-1" aria-hidden>
                📖
              </span>
              {mission.storyBeat}
            </p>

            {intro.exampleWord && intro.exampleWordLabel && (
              <div className="flex items-center gap-3 rounded-2xl border border-[#E6D3AF] bg-white/85 p-2.5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-200 bg-amber-50 text-4xl">
                  {intro.exampleIconKey ? (
                    <StoryIllustration
                      illustrationKey={intro.exampleIconKey}
                      alt=""
                      className="h-full w-full rounded-xl"
                    />
                  ) : (
                    <span aria-hidden>{intro.exampleEmoji ?? '✨'}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                    Пример слова
                  </div>
                  <div className="font-display text-xl font-black text-slate-900">
                    {intro.exampleWordLabel}
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="adventure-letter-intro-word"
                  onClick={playExampleWord}
                  disabled={!soundEnabled}
                  className="ml-auto inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-extrabold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                  Слушать
                </button>
              </div>
            )}

            {intro.words.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500">Скоро прочитаем:</span>
                {intro.words.map((word) => (
                  <span
                    key={word}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-display text-xs font-black text-emerald-900"
                  >
                    {word}
                  </span>
                ))}
              </div>
            )}

            {intro.reviewLetters.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {shownReviewLetters.map((letter) => (
                  <span
                    key={letter}
                    className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg border border-sky-200 bg-white px-1.5 font-display text-base font-black text-slate-800 shadow-xs"
                  >
                    {letter}
                  </span>
                ))}
                {hiddenReviewLetters > 0 && (
                  <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-extrabold text-slate-600">
                    +{hiddenReviewLetters}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-amber-200/70 pt-3">
          {intro.soundCue && (
            <button
              type="button"
              data-testid="adventure-letter-intro-sound"
              onClick={playSound}
              disabled={!soundEnabled}
              className="btn-toy inline-flex min-h-11 items-center gap-1.5 rounded-2xl border-2 border-b-4 border-sky-300 bg-sky-50 px-3.5 py-2 text-sm font-extrabold text-sky-900 hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
            >
              <Volume2 className="h-4 w-4" />
              {intro.letterKind === 'vowel' ? 'Спеть звук' : 'Послушать звук'}
            </button>
          )}
          <button
            type="button"
            data-testid="adventure-letter-intro-replay"
            onClick={playIntro}
            disabled={!soundEnabled}
            className="btn-toy inline-flex min-h-11 items-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6] px-3.5 py-2 text-sm font-extrabold text-slate-800 hover:border-sky-400 disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Повторить рассказ
          </button>
          <button
            type="button"
            data-testid="adventure-letter-intro-start"
            onClick={handleStart}
            className="btn-toy ml-auto inline-flex min-h-11 items-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 py-2 font-display text-sm font-extrabold text-white hover:bg-sky-600 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            {intro.kind === 'letter' || intro.kind === 'prep' ? 'Начать поляну' : 'Продолжить'}
          </button>
        </div>
        <p className="mt-2 text-center text-[11px] font-semibold text-slate-500">
          {isSpeaking ? 'Умка рассказывает…' : 'Нажми «Начать поляну», когда будешь готов.'}
        </p>
      </div>
    </div>
  );
};
