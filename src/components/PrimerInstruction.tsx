import React, { useEffect } from 'react';
import { Volume2 } from 'lucide-react';
import { PRIMER_PROMPTS, type PrimerPromptId } from '../engine/primerPrompts';
import { speakPrimerPrompt } from '../utils/primerSpeech';
import { speakRussian } from '../utils/speech';

interface PrimerInstructionProps {
  promptId: PrimerPromptId;
  soundEnabled: boolean;
  autoPlay?: boolean;
  spokenText?: string;
  displayText?: string;
  className?: string;
}

/**
 * Standard primer instruction banner with a replay button.
 * Prefers task-specific spoken text when provided; otherwise uses bundled Aoede prompt clips.
 */
export const PrimerInstruction: React.FC<PrimerInstructionProps> = ({
  promptId,
  soundEnabled,
  autoPlay = true,
  spokenText,
  displayText,
  className = '',
}) => {
  const visibleText = displayText ?? spokenText ?? PRIMER_PROMPTS[promptId];

  const playInstruction = () => {
    if (spokenText) {
      speakRussian(spokenText, soundEnabled, 0.88, 'sentence');
    } else {
      speakPrimerPrompt(promptId, soundEnabled);
    }
  };

  useEffect(() => {
    if (!autoPlay || !soundEnabled) return;
    const timer = window.setTimeout(() => {
      if (spokenText) {
        speakRussian(spokenText, soundEnabled, 0.88, 'sentence');
      } else {
        speakPrimerPrompt(promptId, soundEnabled);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [promptId, spokenText, soundEnabled, autoPlay]);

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
