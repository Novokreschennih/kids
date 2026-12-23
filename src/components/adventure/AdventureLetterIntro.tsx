import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Info, Play, RotateCcw, Volume2 } from 'lucide-react';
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

export const AdventureLetterIntro: React.FC<AdventureLetterIntroProps> = ({
  intro,
  mission,
  isSpeaking,
  soundEnabled,
  onStart,
}) => {
  const autoPlayedRef = useRef(false);
  const [infoOpen, setInfoOpen] = useState(false);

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

  const handleStart = () => {
    stopActiveSpeech();
    onStart();
  };

  const letterTone =
    intro.letterKind === 'vowel'
      ? 'border-rose-300 bg-rose-50 text-rose-600'
      : intro.letterKind === 'consonant'
        ? 'border-sky-300 bg-sky-50 text-sky-700'
        : 'border-amber-300 bg-amber-50 text-amber-800';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/55 p-3 backdrop-blur-[2px]"
      data-testid="adventure-letter-intro"
      role="dialog"
      aria-modal="true"
      aria-label={`Знакомство с буквой: ${intro.title}`}
    >
      <div className="letter-intro-card my-auto w-full max-w-md rounded-[2rem] border-2 border-[#D4B47A] bg-gradient-to-b from-[#FFF9EE] via-[#FFFDF6] to-[#EEF8E7] p-4 shadow-2xl sm:p-5">
        <div className="letter-intro-main flex items-start gap-3">
          {intro.letter ? (
            <div
              className={`letter-intro-big flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-[1.75rem] border-4 shadow-sm ${letterTone}`}
              data-testid="adventure-letter-intro-letter"
            >
              <span className="font-display text-5xl font-black leading-none">
                {intro.letter}
              </span>
              <span className="mt-0.5 font-display text-base font-black opacity-70">
                {intro.letter.toLowerCase()}
              </span>
            </div>
          ) : (
            <div className="letter-intro-big flex h-24 w-24 shrink-0 items-center justify-center rounded-[1.75rem] border-4 border-amber-300 bg-amber-50 text-5xl shadow-sm">
              {intro.kind === 'prep' ? '🌲' : '📖'}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2">
              <UmkaAvatar size="sm" speaking={isSpeaking} />
              <div className="min-w-0">
                <h3 className="font-display text-xl font-black leading-tight text-slate-900">
                  {intro.title}
                </h3>
                <p className="text-xs font-bold text-slate-600">{intro.subtitle}</p>
              </div>
            </div>
            <p className="text-sm font-semibold leading-snug text-slate-800">{intro.soundHint}</p>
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
              data-testid="adventure-letter-intro-word"
              onClick={playExampleWord}
              disabled={!soundEnabled}
              aria-label="Послушать слово"
              className="ml-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
            >
              <Volume2 className="h-5 w-5" />
            </button>
          </div>
        )}

        <button
          type="button"
          data-testid="adventure-letter-intro-start"
          onClick={handleStart}
          className="letter-intro-start btn-toy mt-4 inline-flex min-h-[4.25rem] w-full items-center justify-center gap-3 rounded-[2rem] border-4 border-b-8 border-emerald-700 bg-emerald-500 px-6 py-3 font-display text-2xl font-black text-white hover:bg-emerald-600 active:translate-y-0.5 cursor-pointer"
        >
          <Play className="h-7 w-7 fill-current" />
          Играть
        </button>

        <div className="letter-intro-actions mt-3 flex items-center justify-center gap-2.5">
          {intro.soundCue && (
            <button
              type="button"
              data-testid="adventure-letter-intro-sound"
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
            data-testid="adventure-letter-intro-replay"
            onClick={playIntro}
            disabled={!soundEnabled}
            aria-label="Повторить рассказ"
            title="Повторить рассказ"
            className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#DFC99B] bg-[#FDFBF6] text-slate-800 hover:border-sky-400 disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setInfoOpen((open) => !open)}
            aria-expanded={infoOpen}
            aria-label="Подробнее о поляне"
            title="Подробнее"
            className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-400 cursor-pointer"
          >
            <Info className="h-5 w-5" />
          </button>
        </div>

        {infoOpen && (
          <div className="mt-3 space-y-2 text-xs font-semibold leading-snug text-slate-700">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-3 py-2">
              ✨ {intro.fact}
            </div>
            <div
              className="grid gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-2.5 sm:grid-cols-2"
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
            <p className="rounded-2xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-sky-950">
              📖 {mission.storyBeat}
            </p>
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
          </div>
        )}
        <p className="letter-intro-footer mt-2 text-center text-[11px] font-semibold text-slate-500">
          {isSpeaking ? 'Умка рассказывает…' : 'Нажми ▶, чтобы начать'}
        </p>
      </div>
    </div>
  );
};
