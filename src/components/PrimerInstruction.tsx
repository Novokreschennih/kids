import React, { useEffect } from 'react';
import { Volume2 } from 'lucide-react';
import { PRIMER_PROMPTS, type PrimerPromptId } from '../engine/primerPrompts';
import { speakPrimerPrompt } from '../utils/primerSpeech';

interface PrimerInstructionProps {
  promptId: PrimerPromptId;
  soundEnabled: boolean;
  autoPlay?: boolean;
  className?: string;
}

/**
 * A standard primer instruction with a replay button.
 * The spoken text is always a bundled Aoede clip, not browser speech.
 */
export const PrimerInstruction: React.FC<PrimerInstructionProps> = ({
  promptId,
  soundEnabled,
  autoPlay = true,
  className = '',
}) => {
  const text = PRIMER_PROMPTS[promptId];

  useEffect(() => {
    if (!autoPlay || !soundEnabled) return;
    const timer = window.setTimeout(() => {
      speakPrimerPrompt(promptId, soundEnabled);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [promptId, soundEnabled, autoPlay]);

  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border-2 border-[#E6D3AF] bg-[#FFFDF9]/96 px-4 py-3 shadow-xs ${className}`}
      data-testid="primer-instruction"
      data-prompt-id={promptId}
    >
      <button
        type="button"
        onClick={() => speakPrimerPrompt(promptId, soundEnabled)}
        aria-label="Послушать задание"
        className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
      >
        <Volume2 className="h-4 w-4" />
      </button>
      <p className="min-w-0 text-sm sm:text-base font-semibold leading-relaxed text-slate-800">
        {text}
      </p>
    </div>
  );
};
