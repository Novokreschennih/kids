import { PRIMER_PROMPTS, type PrimerPromptId } from '../engine/primerPrompts';
import { speakRussian } from './speech';

/** Plays a standard primer instruction with the bundled Gemini/Aoede voice. */
export function speakPrimerPrompt(id: PrimerPromptId, enabled: boolean): void {
  speakRussian(PRIMER_PROMPTS[id], enabled, 0.9, 'sentence');
}
