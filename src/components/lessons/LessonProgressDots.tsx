import React from 'react';

interface LessonProgressDotsProps {
  current: number;
  total: number;
  accent?: 'sky' | 'rose' | 'indigo' | 'emerald' | 'amber' | 'violet';
  label?: string;
}

const ACTIVE_TONES: Record<NonNullable<LessonProgressDotsProps['accent']>, string> = {
  sky: 'bg-sky-500 border-sky-700',
  rose: 'bg-rose-500 border-rose-700',
  indigo: 'bg-indigo-500 border-indigo-700',
  emerald: 'bg-emerald-500 border-emerald-700',
  amber: 'bg-amber-500 border-amber-700',
  violet: 'bg-violet-500 border-violet-700',
};

export const LessonProgressDots: React.FC<LessonProgressDotsProps> = ({
  current,
  total,
  accent = 'sky',
  label,
}) => {
  const safeTotal = Math.max(1, total);
  const safeCurrent = Math.min(Math.max(1, current), safeTotal);
  const pct = Math.round((safeCurrent / safeTotal) * 100);
  const ariaLabel = label ?? `Задание ${safeCurrent} из ${safeTotal}`;

  if (safeTotal > 10) {
    return (
      <div className="flex items-center gap-2.5 min-w-0" aria-label={ariaLabel}>
        <div className="h-3 w-24 sm:w-36 overflow-hidden rounded-full border border-[#DEC79F] bg-[#F5EBD6]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${ACTIVE_TONES[accent].split(' ')[0]}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="font-mono-num text-xs sm:text-sm font-extrabold text-slate-700 whitespace-nowrap">
          {safeCurrent} / {safeTotal}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2" aria-label={ariaLabel}>
      <div className="flex items-center gap-1 sm:gap-1.5" aria-hidden="true">
        {Array.from({ length: safeTotal }).map((_, idx) => {
          const stepNum = idx + 1;
          const isCurrent = stepNum === safeCurrent;
          const isPast = stepNum < safeCurrent;
          return (
            <span
              key={stepNum}
              className={`inline-block rounded-full border transition-all ${
                isCurrent
                  ? `h-3.5 w-6 sm:w-7 ${ACTIVE_TONES[accent]} shadow-2xs`
                  : isPast
                    ? 'h-3 w-3 bg-emerald-400 border-emerald-600'
                    : 'h-2.5 w-2.5 bg-[#EFE2C6] border-[#D5BC8E]'
              }`}
            />
          );
        })}
      </div>
      <span className="font-mono-num text-xs font-extrabold text-slate-500 whitespace-nowrap">
        {safeCurrent}/{safeTotal}
      </span>
    </div>
  );
};
