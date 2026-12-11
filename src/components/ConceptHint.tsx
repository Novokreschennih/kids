import React from 'react';
import { Lightbulb, Volume2 } from 'lucide-react';
import { CONCEPTS, ConceptId } from '../engine/concepts';
import { speakRussian } from '../utils/speech';

interface ConceptHintProps {
  concepts: ConceptId[];
  soundEnabled: boolean;
  /** Compact is used inside already dense lesson cards. */
  compact?: boolean;
}

export const ConceptHint: React.FC<ConceptHintProps> = ({ concepts, soundEnabled, compact = false }) => {
  const items = concepts.map((id) => CONCEPTS[id]).filter(Boolean);
  if (items.length === 0) return null;

  return (
    <section
      className={`rounded-2xl border border-sky-200 bg-sky-50/75 ${
        compact ? 'p-3 space-y-2' : 'p-4 space-y-3'
      }`}
      aria-label="Короткое объяснение"
      data-testid="concept-hint"
    >
      <div className={`grid gap-2 ${items.length > 1 ? 'sm:grid-cols-2 sm:gap-3' : ''}`}>
        {items.map((concept) => (
          <div
            key={concept.id}
            className="flex items-start gap-2.5 rounded-xl bg-white/70 p-2.5"
            data-testid={`concept-hint-${concept.id}`}
          >
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-extrabold uppercase tracking-wide text-sky-800">
                {concept.title}
              </div>
              <p className="text-sm font-medium text-slate-700">{concept.childText}</p>
            </div>
            <button
              type="button"
              onClick={() => speakRussian(concept.childText, soundEnabled, 0.88, 'sentence')}
              aria-label={`Послушать объяснение: ${concept.title}`}
              className="ml-auto inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-white px-2 text-sky-700 hover:bg-sky-50 cursor-pointer"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
};
