import React, { useCallback, useEffect, useState } from 'react';
import { Play, RotateCcw, Volume2 } from 'lucide-react';
import type { LetterIntroContent } from '../../engine/letterIntros';
import {
  getLocalSpeechClipPath,
  playLocalSpeechSequence,
  stopActiveSpeech,
  subscribeSpeechStatus,
} from '../../utils/speech';
import { StoryIllustration } from '../StoryIllustration';
import { UmkaAvatar } from '../UmkaAvatar';

interface PrimerLessonIntroProps {
  intro: LetterIntroContent;
  soundEnabled: boolean;
  onStart: () => void;
}

const LETTER_TONES: Record<string, string> = {
  vowel: 'border-rose-300 bg-rose-50 text-rose-600',
  consonant: 'border-sky-300 bg-sky-50 text-sky-700',
  sign: 'border-amber-300 bg-amber-50 text-amber-800',
};

export const PrimerLessonIntro: React.FC<PrimerLessonIntroProps> = ({
  intro,
  soundEnabled,
  onStart,
}) => {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => subscribeSpeechStatus((text) => setSpeaking(Boolean(text))), []);

  const playClipPaths = useCallback(
    (paths: Array<string | null | undefined>) => {
      if (!soundEnabled) return;
      const valid = paths.filter((path): path is string => Boolean(path));
      if (valid.length > 0) void playLocalSpeechSequence(valid, true);
    },
    [soundEnabled]
  );

  const playIntro = useCallback(() => {
    playClipPaths([getLocalSpeechClipPath(intro.spokenText, 'sentence')]);
  }, [intro.spokenText, playClipPaths]);

  const playSound = useCallback(() => {
    if (!intro.soundCue) return;
    playClipPaths([getLocalSpeechClipPath(intro.soundCue, 'phoneme')]);
  }, [intro.soundCue, playClipPaths]);

  const playExampleWord = useCallback(() => {
    if (!intro.exampleWord) return;
    playClipPaths([getLocalSpeechClipPath(intro.exampleWord, 'word')]);
  }, [intro.exampleWord, playClipPaths]);

  useEffect(() => {
    playIntro();
    return () => {
      stopActiveSpeech();
    };
  }, [playIntro]);

  const handleStart = () => {
    stopActiveSpeech();
    onStart();
  };

  const tone = intro.letterKind ? LETTER_TONES[intro.letterKind] ?? LETTER_TONES.consonant : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/55 p-3 backdrop-blur-[2px]"
      data-testid="primer-lesson-intro"
      role="dialog"
      aria-modal="true"
      aria-label={intro.title}
    >
      <div className="letter-intro-card my-auto w-full max-w-md rounded-[2rem] border-2 border-[#D4B47A] bg-gradient-to-b from-[#FFF9EE] via-[#FFFDF6] to-[#EEF8E7] p-4 shadow-2xl sm:p-5">
        <div className="letter-intro-main flex items-start gap-3">
          {intro.letter ? (
            <div
              className={`letter-intro-big flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-[1.75rem] border-4 shadow-sm ${tone}`}
              data-testid="primer-intro-letter"
            >
              <span className="font-display text-5xl font-black leading-none">
                {intro.letter}
              </span>
              <span className="mt-0.5 font-display text-base font-black opacity-70">
                {intro.letter.toLowerCase()}
              </span>
            </div>
          ) : (
            <div
              className="letter-intro-big flex h-24 w-24 shrink-0 items-center justify-center rounded-[1.75rem] border-4 border-amber-300 bg-amber-50 text-5xl shadow-sm"
              data-testid="primer-intro-letter"
            >
              📖
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2">
              <UmkaAvatar size="sm" speaking={speaking} />
              <div className="min-w-0">
                <h3 className="font-display text-xl font-black leading-tight text-slate-900">
                  {intro.title}
                </h3>
                <p className="text-xs font-bold text-slate-600">{intro.subtitle}</p>
              </div>
            </div>
            <p className="text-sm font-semibold leading-snug text-slate-800">
              {intro.soundHint}
            </p>
          </div>
        </div>

        {intro.exampleWord && intro.exampleWordLabel && (
          <div className="letter-intro-example mt-3 flex items-center gap-3 rounded-2xl border border-[#E6D3AF] bg-white/85 p-2">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-200 bg-amber-50 text-3xl">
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
                Например
              </div>
              <div className="font-display text-lg font-black text-slate-900">
                {intro.exampleWordLabel}
              </div>
            </div>
            <button
              type="button"
              data-testid="primer-intro-word"
              onClick={playExampleWord}
              disabled={!soundEnabled}
              aria-label="Послушать слово"
              title="Послушать слово"
              className="ml-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
            >
              <Volume2 className="h-5 w-5" />
            </button>
          </div>
        )}

        {!intro.letter && intro.reviewLetters.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-2">
            {intro.reviewLetters.slice(0, 8).map((letter) => (
              <span
                key={letter}
                className="inline-flex h-8 min-w-8 items-center justify-center rounded-xl border border-amber-300 bg-white px-1.5 font-display text-lg font-black text-amber-900"
              >
                {letter}
              </span>
            ))}
          </div>
        )}

        <button
          type="button"
          data-testid="primer-intro-start"
          onClick={handleStart}
          className="letter-intro-start btn-toy mt-4 inline-flex min-h-[4.25rem] w-full items-center justify-center gap-3 rounded-[2rem] border-4 border-b-8 border-emerald-700 bg-emerald-500 px-6 py-3 font-display text-2xl font-black text-white hover:bg-emerald-600 active:translate-y-0.5 cursor-pointer"
        >
          <Play className="h-7 w-7 fill-current" />
          Начать урок
        </button>

        <div className="letter-intro-actions mt-3 flex items-center justify-center gap-2.5">
          {intro.soundCue && (
            <button
              type="button"
              data-testid="primer-intro-sound"
              onClick={playSound}
              disabled={!soundEnabled}
              aria-label={intro.letterKind === 'vowel' ? 'Спеть звук' : 'Послушать звук'}
              title={intro.letterKind === 'vowel' ? 'Спеть звук' : 'Послушать звук'}
              className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
            >
              <Volume2 className="h-5 w-5" />
            </button>
          )}
          <button
            type="button"
            data-testid="primer-intro-replay"
            onClick={playIntro}
            disabled={!soundEnabled}
            aria-label="Повторить рассказ Умки"
            title="Повторить рассказ Умки"
            className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#DFC99B] bg-[#FDFBF6] text-slate-800 hover:border-sky-400 disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="h-5 w-5" />
          </button>
        </div>
        <p className="letter-intro-footer mt-2 text-center text-[11px] font-semibold text-slate-500">
          {speaking ? 'Умка рассказывает…' : 'Нажми «Начать урок»'}
        </p>
      </div>
    </div>
  );
};
