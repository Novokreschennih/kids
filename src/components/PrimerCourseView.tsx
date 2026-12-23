import React, { useState } from 'react';
import { getLetterMasteryTotals } from '../engine/letterMastery';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Lock,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  highestUnlockedPilotLesson,
  PILOT_LESSON_COUNT,
  PRIMER_LESSONS,
  PRIMER_STAGES,
  type PrimerLessonSpec,
} from '../engine/primerCourse';
import type { ErrorPatternId, LearnerState } from '../engine/mastery';
import { PrimerLessonRunner } from './lessons/PrimerLessonRunner';

interface PrimerCourseViewProps {
  state: LearnerState;
  initialLessonNumber?: number | null;
  onAttempt: (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    errorPattern?: ErrorPatternId;
    unlockedWord?: string;
  }) => void;
  onCompleteLesson: (lessonNumber: number) => void;
  onUpdateStep: (lessonNumber: number, stepIndex: number) => void;
  onOpenParentCurriculum?: () => void;
  onOpenAdventure?: (levelNumber: number) => void;
  onBackToMap: () => void;
}

const PILOT_PLAYABLE_LESSONS = PRIMER_LESSONS.filter((lesson) => lesson.isPilotPlayable);

const LESSON_CARD_BADGE_COLORS: Record<number, string> = {
  1: 'border-sky-300 bg-sky-50 text-sky-700',
  2: 'border-rose-300 bg-rose-50 text-rose-700',
  3: 'border-rose-300 bg-rose-50 text-rose-700',
  4: 'border-rose-300 bg-rose-50 text-rose-700',
  5: 'border-rose-300 bg-rose-50 text-rose-700',
  6: 'border-rose-300 bg-rose-50 text-rose-700',
  7: 'border-rose-300 bg-rose-50 text-rose-700',
  8: 'border-indigo-300 bg-indigo-50 text-indigo-700',
};

export const PrimerCourseView: React.FC<PrimerCourseViewProps> = ({
  state,
  initialLessonNumber = null,
  onAttempt,
  onCompleteLesson,
  onUpdateStep,
  onOpenParentCurriculum,
  onOpenAdventure,
  onBackToMap,
}) => {
  const completed = state.primerCourse.completedLessonNumbers.filter(
    (n) => n >= 1 && n <= PILOT_LESSON_COUNT
  );
  const highestUnlocked = highestUnlockedPilotLesson(completed);
  const resumePilotLesson = highestUnlocked;
  const masteryTotals = getLetterMasteryTotals(state.letterMastery);
  const completedPilotCount = completed.length;
  const recommendedGlade = Math.min(
    PILOT_LESSON_COUNT,
    Math.max(1, completedPilotCount > 0 ? Math.max(...completed) : 1)
  );
  const stageSections = PRIMER_STAGES.map((stage) => {
    const lessons = PILOT_PLAYABLE_LESSONS.filter((lesson) => lesson.stageId === stage.id);
    const doneCount = lessons.filter((lesson) => completed.includes(lesson.lessonNumber)).length;
    return { stage, lessons, doneCount };
  });
  const STAGE_TONES: Record<string, string> = {
    prep: 'border-sky-200 bg-sky-50/50',
    vowels: 'border-rose-200 bg-rose-50/40',
    first_consonants: 'border-indigo-200 bg-indigo-50/40',
    words_syllables: 'border-emerald-200 bg-emerald-50/40',
    sentences: 'border-amber-200 bg-amber-50/40',
    texts: 'border-violet-200 bg-violet-50/40',
    consolidation: 'border-teal-200 bg-teal-50/40',
  };

  const [activeLessonNumber, setActiveLessonNumber] = useState<number | null>(() =>
    initialLessonNumber &&
    initialLessonNumber >= 1 &&
    initialLessonNumber <= PILOT_LESSON_COUNT &&
    initialLessonNumber <= highestUnlocked
      ? initialLessonNumber
      : null
  );

  if (activeLessonNumber !== null) {
    const savedStep =
      state.primerCourse.currentLessonNumber === activeLessonNumber
        ? state.primerCourse.currentStepIndex
        : 0;
    return (
      <PrimerLessonRunner
        key={activeLessonNumber}
        lessonNumber={activeLessonNumber}
        initialStepIndex={savedStep}
        state={state}
        onAttempt={onAttempt}
        onCompleteLesson={onCompleteLesson}
        onUpdateStep={(stepIndex) => onUpdateStep(activeLessonNumber, stepIndex)}
        onSelectLesson={(nextNum) => setActiveLessonNumber(nextNum)}
        onOpenAdventure={onOpenAdventure}
        onBackToCourse={() => setActiveLessonNumber(null)}
      />
    );
  }

  const currentPilotLesson =
    PILOT_PLAYABLE_LESSONS.find((lesson) => lesson.lessonNumber === resumePilotLesson) ??
    PILOT_PLAYABLE_LESSONS[0];
  return (
    <div
      className="map-screen-landscape min-h-[100dvh] w-full max-w-xl mx-auto px-4 py-4 flex flex-col justify-center gap-4"
      data-testid="primer-course-view"
    >
      <button
        type="button"
        onClick={onBackToMap}
        aria-label="Назад"
        title="Назад"
        className="map-back-btn self-start inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6]/95 text-slate-800 hover:border-sky-400 cursor-pointer"
      >
        <ArrowLeft className="h-5 w-5" />
      </button>

      <section className="map-hero-card hc-surface rounded-[2rem] border-2 border-[#D4B47A] bg-gradient-to-b from-[#FFF9EE] via-[#FFFDF6] to-[#F2FAEC] p-5 text-center shadow-[0_18px_48px_rgba(88,63,28,0.14)] space-y-4">
        <div className="map-hero-badge inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
          <BookOpen className="h-3.5 w-3.5" />
          Букварь с Умкой
        </div>
        <div className="map-hero-visual mx-auto flex h-28 w-28 items-center justify-center rounded-[2rem] border-4 border-sky-200 bg-white font-display text-6xl font-black text-sky-700 shadow-sm">
          {currentPilotLesson.targetLetter ?? '👂'}
        </div>
        <div className="map-hero-copy space-y-1">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Урок {resumePilotLesson} из {PILOT_LESSON_COUNT}
          </div>
          <h1 className="map-hero-title font-display text-2xl font-black leading-tight text-slate-900">
            {currentPilotLesson.title}
          </h1>
        </div>
        <button
          type="button"
          data-testid="primer-continue-pilot-btn"
          onClick={() => setActiveLessonNumber(resumePilotLesson)}
          className="map-hero-play btn-toy inline-flex min-h-[4.25rem] w-full items-center justify-center gap-3 rounded-[2rem] border-4 border-b-8 border-sky-700 bg-sky-500 px-6 py-3 font-display text-2xl font-black text-white hover:bg-sky-600 active:translate-y-0.5 cursor-pointer"
        >
          <Play className="h-7 w-7 fill-current" />
          Играть
        </button>
      </section>

      <details
        className="map-details-panel rounded-2xl border border-[#DFC99B] bg-[#FDFBF6]/90 px-4 py-3"
        data-testid="primer-all-lessons"
      >
        <summary className="cursor-pointer list-none text-sm font-extrabold text-slate-700 select-none">
          Все уроки · пройдено {completed.length} из {PILOT_PLAYABLE_LESSONS.length}
        </summary>
        <div className="mt-3 space-y-4">
          <div
            className="inline-flex flex-wrap items-center gap-2 rounded-full border border-sky-200 bg-sky-50/80 px-3 py-1 text-[11px] font-extrabold text-sky-900"
            data-testid="primer-letter-mastery"
          >
            <span>Буквы: освоено {masteryTotals.mastered} из 33</span>
            <span>· в работе {masteryTotals.practiced + masteryTotals.learning}</span>
          </div>
          {stageSections.map(({ stage, lessons, doneCount }) => {
            const pct = lessons.length > 0 ? Math.round((doneCount / lessons.length) * 100) : 0;
            return (
              <section
                key={stage.id}
                data-testid={`primer-stage-${stage.id}`}
                className={`rounded-3xl border-2 p-3 space-y-2.5 ${
                  STAGE_TONES[stage.id] ?? 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-black text-slate-900">
                      {stage.title}
                    </h2>
                    <p className="text-[11px] font-semibold text-slate-600">{stage.description}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white bg-white/80 px-2 py-0.5 text-[11px] font-extrabold text-slate-700">
                    {doneCount} из {lessons.length}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/80">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {lessons.map((lesson) => {
                    const isDone = completed.includes(lesson.lessonNumber);
                    const isCurrent = resumePilotLesson === lesson.lessonNumber;
                    const isLocked = !isDone && lesson.lessonNumber > highestUnlocked;
                    return (
                      <ChildPrimerLessonCard
                        key={lesson.lessonNumber}
                        lesson={lesson}
                        isDone={isDone}
                        isCurrent={isCurrent}
                        isLocked={isLocked}
                        onPlay={() => {
                          if (!isLocked) setActiveLessonNumber(lesson.lessonNumber);
                        }}
                      />
                    );
                  })}
                </div>
              </section>
            );
          })}
          {onOpenAdventure && (
            <button
              type="button"
              data-testid="primer-open-adventure"
              onClick={() => onOpenAdventure(recommendedGlade)}
              className="btn-toy inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-4 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-600 cursor-pointer"
            >
              Играть поляну {recommendedGlade} в Приключении
            </button>
          )}
          {onOpenParentCurriculum && (
            <button
              type="button"
              data-testid="open-parent-curriculum-btn"
              onClick={onOpenParentCurriculum}
              className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5 text-slate-500" />
              Программа 40 уроков для родителей
            </button>
          )}
        </div>
      </details>
    </div>
  );
};

interface ChildPrimerLessonCardProps {
  lesson: PrimerLessonSpec;
  isDone: boolean;
  isCurrent: boolean;
  isLocked: boolean;
  onPlay: () => void;
}

const ChildPrimerLessonCard: React.FC<ChildPrimerLessonCardProps> = ({
  lesson,
  isDone,
  isCurrent,
  isLocked,
  onPlay,
}) => {
  const badgeTone =
    LESSON_CARD_BADGE_COLORS[lesson.lessonNumber] ?? 'border-rose-300 bg-rose-50 text-rose-700';

  return (
    <article
      data-testid={`primer-lesson-card-${lesson.lessonNumber}`}
      className={`flex flex-col justify-between rounded-3xl border-2 p-4 transition-shadow ${
        isLocked
          ? 'border-slate-200 bg-slate-50/80 opacity-80'
          : isCurrent
            ? 'border-amber-400 bg-[#FFF9EB] shadow-md ring-2 ring-amber-200/70'
            : isDone
              ? 'border-emerald-300 bg-emerald-50/45'
              : 'border-[#E6D3AF] bg-[#FDFBF6]'
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
            Урок {lesson.lessonNumber}
          </span>
          <div className="flex items-center gap-1.5">
            {isLocked && (
              <span
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-slate-500"
                aria-label="Урок откроется после предыдущих"
              >
                <Lock className="h-3.5 w-3.5" />
              </span>
            )}
            {isCurrent && !isDone && !isLocked && (
              <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                Сейчас
              </span>
            )}
            {isDone && (
              <span
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white"
                aria-label="Урок пройден"
              >
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 font-display text-3xl font-black ${badgeTone}`}
          >
            {lesson.targetLetter ?? '👂'}
          </span>
          <h2 className="font-display text-base font-black leading-snug text-slate-900">
            {lesson.title}
          </h2>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-[#EFE2C6]">
        <button
          type="button"
          data-testid={`start-primer-lesson-${lesson.lessonNumber}`}
          disabled={isLocked}
          onClick={onPlay}
          className={`btn-toy w-full inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl px-3 py-2 font-display text-sm font-extrabold border-b-4 ${
            isLocked
              ? 'cursor-not-allowed border-slate-300 bg-slate-200 text-slate-500'
              : 'cursor-pointer border-sky-700 bg-sky-500 text-white hover:bg-sky-600'
          }`}
        >
          {isLocked ? <Lock className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
          {isLocked ? 'Сначала предыдущий урок' : isDone ? 'Повторить' : 'Играть'}
        </button>
      </div>
    </article>
  );
};
