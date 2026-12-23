import React, { useEffect, useRef } from 'react';
import { Volume2 } from 'lucide-react';
import { PRIMER_PROMPTS, type PrimerPromptId } from '../engine/primerPrompts';
import { speakPrimerPrompt } from '../utils/primerSpeech';
import { getLocalSpeechClipPath, speakRussian } from '../utils/speech';

interface PrimerInstructionProps {
  promptId: PrimerPromptId;
  soundEnabled: boolean;
  spokenText?: string;
  displayText?: string;
  className?: string;
  /** Ключ появившегося задания: при его смене инструкция озвучивается один раз. */
  autoPlayKey?: string;
}

/**
 * Standard primer instruction banner with a replay button.
 * Audio never starts on its own: primer tasks mention the target letter,
 * syllable or word, so they must only be played by an explicit tap.
 * Prefers task-specific spoken text when provided; otherwise uses bundled Aoede prompt clips.
 */
export const PrimerInstruction: React.FC<PrimerInstructionProps> = ({
  promptId,
  soundEnabled,
  spokenText,
  displayText,
  className = '',
  autoPlayKey,
}) => {
  const visibleText = displayText ?? spokenText ?? PRIMER_PROMPTS[promptId];
  const autoPlayedKeyRef = useRef<string | null>(null);

  const playInstruction = () => {
    if (spokenText) {
      const hasOwnClip =
        Boolean(getLocalSpeechClipPath(spokenText, 'sentence')) ||
        Boolean(getLocalSpeechClipPath(spokenText, 'word')) ||
        Boolean(getLocalSpeechClipPath(spokenText, 'syllable'));
      if (hasOwnClip) {
        speakRussian(spokenText, soundEnabled, 0.88, 'sentence');
      } else {
        // Для новых уроков 9–40 сначала используем общий озвученный промпт,
        // не уходя в рантайм-TTS; конкретный текст остаётся на экране.
        speakPrimerPrompt(promptId, soundEnabled);
      }
    } else {
      speakPrimerPrompt(promptId, soundEnabled);
    }
  };

  useEffect(() => {
    if (!autoPlayKey || !soundEnabled) return;
    if (autoPlayedKeyRef.current === autoPlayKey) return;
    // Небольшая задержка после появления экрана: не перебиваем вступление/переход
    // и даём React закончить отрисовку нового задания.
    const timer = window.setTimeout(() => {
      if (autoPlayedKeyRef.current === autoPlayKey) return;
      autoPlayedKeyRef.current = autoPlayKey;
      playInstruction();
    }, 320);
    return () => window.clearTimeout(timer);
    // playInstruction зависит только от текста/промпта/звука; ключ задания — главный триггер.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlayKey, soundEnabled, spokenText, promptId]);

  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border-2 border-[#E6D3AF] bg-[#FFFDF9]/96 px-4 py-3 shadow-xs ${className}`}
      data-testid="primer-instruction"
      data-prompt-id={promptId}
    >
      <button
        type="button"
        onClick={playInstruction}
        aria-label="Послушать задание"
        className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
      >
        <Volume2 className="h-5 w-5" />
      </button>
      <p className="min-w-0 text-sm sm:text-base font-bold leading-relaxed text-slate-800">
        {visibleText}
      </p>
    </div>
  );
};
