import React from 'react';
import { ArrowRight, CheckCircle2, Sparkles, Volume2 } from 'lucide-react';
import umkaPortraitImg from '../../assets/images/companion_owl_umka_1796011483290.jpg';
import { LEVEL_LESSONS, LessonNumber } from '../../engine/lessons';
import { useLessonIntro } from './useLessonIntro';

interface LessonSubNavProps {
  levelId: number;
  activeLesson: LessonNumber;
  completedLessons?: LessonNumber[];
  accent?: 'sky' | 'rose' | 'indigo' | 'emerald' | 'amber' | 'violet';
  soundEnabled?: boolean;
  autoPlayIntro?: boolean;
  onSelectLesson: (lesson: LessonNumber) => void;
}

const ACCENT_ACTIVE: Record<NonNullable<LessonSubNavProps['accent']>, string> = {
  sky: 'bg-sky-500 text-white border-sky-700 shadow-sm',
  rose: 'bg-rose-500 text-white border-rose-700 shadow-sm',
  indigo: 'bg-indigo-500 text-white border-indigo-700 shadow-sm',
  emerald: 'bg-emerald-600 text-white border-emerald-800 shadow-sm',
  amber: 'bg-amber-500 text-white border-amber-700 shadow-sm',
  violet: 'bg-violet-600 text-white border-violet-800 shadow-sm',
};

const ACCENT_IDLE: Record<NonNullable<LessonSubNavProps['accent']>, string> = {
  sky: 'bg-[#FDFBF6]/95 text-slate-800 border-sky-200 hover:border-sky-400 hover:bg-sky-50/70',
  rose: 'bg-[#FDFBF6]/95 text-slate-800 border-rose-200 hover:border-rose-400 hover:bg-rose-50/70',
  indigo: 'bg-[#FDFBF6]/95 text-slate-800 border-indigo-200 hover:border-indigo-400 hover:bg-indigo-50/70',
  emerald: 'bg-[#FDFBF6]/95 text-slate-800 border-emerald-200 hover:border-emerald-400 hover:bg-emerald-50/70',
  amber: 'bg-[#FDFBF6]/95 text-slate-800 border-amber-200 hover:border-amber-400 hover:bg-amber-50/70',
  violet: 'bg-[#FDFBF6]/95 text-slate-800 border-violet-200 hover:border-violet-400 hover:bg-violet-50/70',
};

export const LessonSubNav: React.FC<LessonSubNavProps> = ({
  levelId,
  activeLesson,
  completedLessons = [],
  accent = 'sky',
  soundEnabled = false,
  autoPlayIntro = true,
  onSelectLesson,
}) => {
  const lessons = LEVEL_LESSONS[levelId] ?? [];
  const isActiveLessonCompleted = completedLessons.includes(activeLesson);
  const { introText, replayIntro } = useLessonIntro({
    levelId,
    soundEnabled,
    autoPlay: autoPlayIntro,
    completed: isActiveLessonCompleted,
  });

  return (
    <nav aria-label="Уроки уровня" data-testid={`level-${levelId}-lesson-nav`}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {lessons.map((lesson) => {
          const isActive = lesson.lessonNumber === activeLesson;
          const isDone = completedLessons.includes(lesson.lessonNumber);
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => onSelectLesson(lesson.lessonNumber)}
              aria-pressed={isActive}
              data-testid={`lesson-tab-${lesson.lessonNumber}`}
              className={`btn-toy text-left rounded-2xl border-2 border-b-4 px-3.5 py-2.5 transition-colors cursor-pointer ${
                isActive ? ACCENT_ACTIVE[accent] : ACCENT_IDLE[accent]
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[11px] font-extrabold uppercase tracking-wide ${
                    isActive ? 'text-white/90' : 'text-slate-500'
                  }`}
                >
                  Урок {lesson.lessonNumber}
                </span>
                {isDone && (
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-emerald-600'}`}
                    aria-label="Урок пройден"
                  />
                )}
              </div>
              <div className="font-display text-sm sm:text-base font-black leading-snug mt-0.5">
                {lesson.title}
              </div>
              <div
                className={`text-xs mt-0.5 leading-snug line-clamp-1 ${
                  isActive ? 'text-white/90' : 'text-slate-500'
                }`}
              >
                {lesson.subtitle}
              </div>
            </button>
          );
        })}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {soundEnabled && (
          <button
            type="button"
            onClick={replayIntro}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-[#FDFBF6]/95 px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:border-sky-300 hover:text-sky-800 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Слушать задание
          </button>
        )}
        <span className="text-xs leading-snug text-slate-500">{introText}</span>
      </div>
    </nav>
  );
};

interface LessonStepCompleteCardProps {
  levelId: number;
  lessonNumber: LessonNumber;
  onNextLesson?: (next: LessonNumber) => void;
  onBackToLessons?: () => void;
  onFinishLevel: () => void;
}

export const LessonStepCompleteCard: React.FC<LessonStepCompleteCardProps> = ({
  levelId,
  lessonNumber,
  onNextLesson,
  onBackToLessons,
  onFinishLevel,
}) => {
  const lessons = LEVEL_LESSONS[levelId] ?? [];
  const currentMeta = lessons.find((l) => l.lessonNumber === lessonNumber);
  const currentIndex = lessons.findIndex((l) => l.lessonNumber === lessonNumber);
  const nextMeta =
    currentIndex >= 0 && currentIndex + 1 < lessons.length
      ? lessons[currentIndex + 1]
      : lessons.find((l) => l.lessonNumber === lessonNumber + 1) ?? null;
  const nextNumber = nextMeta?.lessonNumber ?? null;

  return (
    <div
      data-testid={`lesson-${lessonNumber}-complete-banner`}
      className="animate-card-pop max-w-2xl w-full mx-auto hc-surface rounded-3xl border-2 border-[#D4B47A] bg-gradient-to-b from-[#FFF8EB] via-[#FDFBF6] to-[#ECFDF5] p-5 sm:p-8 text-center space-y-4 shadow-[0_18px_48px_rgba(88,63,28,0.16)]"
    >
      <div className="flex items-center justify-center gap-3">
        <span className="h-14 w-14 overflow-hidden rounded-full border-2 border-amber-300 bg-[#FDFBF6] shadow-sm">
          <img src={umkaPortraitImg} alt="" aria-hidden="true" className="h-full w-full object-cover scale-110" />
        </span>
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 border-2 border-emerald-300 text-emerald-700">
          <Sparkles className="w-6 h-6" />
        </span>
      </div>

      <div className="space-y-1">
        <div className="text-xs font-extrabold uppercase tracking-wide text-emerald-700">
          Урок {lessonNumber} пройден
        </div>
        <h3 className="font-display text-2xl sm:text-3xl font-black text-slate-900">
          {currentMeta?.title ?? `Урок ${lessonNumber}`} — молодец!
        </h3>
        <p className="text-sm text-slate-600">
          {nextMeta
            ? `Дальше — Урок ${nextMeta.lessonNumber}: «${nextMeta.title}».`
            : 'Все уроки этого уровня пройдены!'}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        {nextNumber && onNextLesson && (
          <button
            type="button"
            onClick={() => onNextLesson(nextNumber)}
            className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl bg-sky-500 text-white font-display font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
          >
            Перейти к уроку {nextNumber}
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
        {onBackToLessons && (
          <button
            type="button"
            onClick={onBackToLessons}
            className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl border-2 border-b-4 border-[#DEC79F] bg-[#FDFBF6] text-slate-800 font-display font-extrabold hover:bg-[#FFF8EB] cursor-pointer"
          >
            К урокам
          </button>
        )}
        <button
          type="button"
          onClick={onFinishLevel}
          className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
        >
          Завершить тренировку
          <CheckCircle2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
