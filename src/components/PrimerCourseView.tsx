import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  PRIMER_LESSONS,
  PRIMER_STAGES,
  type PrimerLessonSpec,
  type PrimerStageId,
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
  onBackToMap: () => void;
}

const STAGE_BADGE_TONES: Record<PrimerStageId, string> = {
  prep: 'bg-sky-100 text-sky-900 border-sky-300',
  vowels: 'bg-rose-100 text-rose-900 border-rose-300',
  first_consonants: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  words_syllables: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  sentences: 'bg-amber-100 text-amber-900 border-amber-300',
  texts: 'bg-violet-100 text-violet-900 border-violet-300',
  consolidation: 'bg-teal-100 text-teal-900 border-teal-300',
};

export const PrimerCourseView: React.FC<PrimerCourseViewProps> = ({
  state,
  initialLessonNumber = null,
  onAttempt,
  onCompleteLesson,
  onBackToMap,
}) => {
  const [activeLessonNumber, setActiveLessonNumber] = useState<number | null>(
    initialLessonNumber && initialLessonNumber >= 1 && initialLessonNumber <= 8
      ? initialLessonNumber
      : null
  );
  const [previewLessonNumber, setPreviewLessonNumber] = useState<number | null>(null);

  const completed = state.primerCourse.completedLessonNumbers;
  const currentLesson = state.primerCourse.currentLessonNumber;
  const resumePilotLesson = Math.min(8, Math.max(1, currentLesson));

  if (activeLessonNumber !== null) {
    return (
      <PrimerLessonRunner
        lessonNumber={activeLessonNumber}
        state={state}
        onAttempt={onAttempt}
        onCompleteLesson={onCompleteLesson}
        onSelectLesson={(nextNum) => setActiveLessonNumber(nextNum)}
        onBackToCourse={() => setActiveLessonNumber(null)}
      />
    );
  }

  return (
    <div className="max-w-6xl w-full mx-auto space-y-5" data-testid="primer-course-view">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToMap}
          className="btn-toy inline-flex min-h-11 items-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#DFC99B] bg-[#FDFBF6]/95 px-4 py-2 text-sm font-extrabold text-slate-800 hover:border-sky-400 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          На карту
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-2xl border border-[#DFC99B] bg-[#FDFBF6]/95 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-800">
            <BookOpen className="h-4 w-4 text-sky-700" />
            <span>
              Пройдено: <span className="font-mono-num">{completed.length}</span> / 40 уроков
            </span>
          </div>
          <button
            type="button"
            data-testid="primer-continue-pilot-btn"
            onClick={() => setActiveLessonNumber(resumePilotLesson)}
            className="btn-toy inline-flex min-h-11 items-center gap-2 rounded-2xl bg-sky-500 px-5 py-2 font-display text-sm font-extrabold text-white border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            Открыть урок {resumePilotLesson}
          </button>
        </div>
      </div>

      {/* Course Overview Banner */}
      <section className="hc-surface rounded-3xl border-2 border-[#D4B47A] bg-gradient-to-br from-[#FFF9EE] via-[#FDFBF6] to-[#F2FAEC] p-5 sm:p-6 shadow-[0_14px_38px_rgba(88,63,28,0.12)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-3 py-0.5 text-xs font-extrabold text-amber-900 mb-2">
              <Sparkles className="h-3.5 w-3.5" />
              Методический букварь · 33 буквы по порядку
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-black text-slate-900">
              Курс «Читаем с нуля» — 40 уроков
            </h1>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-2 text-xs font-bold text-emerald-900">
            Пилот 1–8 уроков (Подготовка + А, О, У, И, Ы, Э + М) открыт для игры
          </div>
        </div>
        <p className="text-sm text-slate-700 max-w-3xl">
          Каждая новая буква вводится звуковым способом без побуквенных названий («ммм», не «эм»).
          В каждом уроке встречаются только уже изученные буквы — ребёнок читает осознанно, без угадывания.
        </p>

        {/* Quick 7-stage anchor pills */}
        <div className="flex flex-wrap gap-2 pt-1">
          {PRIMER_STAGES.map((stage) => (
            <a
              key={stage.id}
              href={`#primer-stage-${stage.id}`}
              className={`rounded-xl border px-3 py-1 text-xs font-extrabold transition-transform hover:-translate-y-0.5 ${STAGE_BADGE_TONES[stage.id]}`}
            >
              {stage.order}. {stage.title}
            </a>
          ))}
        </div>
      </section>

      {/* 7 Stages & 40 Lessons */}
      <div className="space-y-6">
        {PRIMER_STAGES.map((stage) => {
          const lessonsInStage = PRIMER_LESSONS.filter((l) => l.stageId === stage.id);
          return (
            <section
              key={stage.id}
              id={`primer-stage-${stage.id}`}
              data-testid={`primer-stage-${stage.id}`}
              className="hc-surface rounded-3xl border-2 border-[#E6D3AF] bg-[#FFFDF8]/96 p-4 sm:p-6 space-y-4 shadow-sm"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span
                    className={`inline-block rounded-lg border px-2.5 py-0.5 text-xs font-extrabold ${STAGE_BADGE_TONES[stage.id]}`}
                  >
                    Этап {stage.order} из 7
                  </span>
                  <h2 className="mt-1.5 font-display text-xl sm:text-2xl font-black text-slate-900">
                    {stage.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">{stage.description}</p>
                </div>
                <span className="text-xs font-bold text-slate-500">
                  Уроки {lessonsInStage[0]?.lessonNumber}–
                  {lessonsInStage[lessonsInStage.length - 1]?.lessonNumber}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {lessonsInStage.map((lesson) => {
                  const isDone = completed.includes(lesson.lessonNumber);
                  const isCurrent = currentLesson === lesson.lessonNumber;
                  const isPreviewOpen = previewLessonNumber === lesson.lessonNumber;

                  return (
                    <LessonCard
                      key={lesson.lessonNumber}
                      lesson={lesson}
                      isDone={isDone}
                      isCurrent={isCurrent}
                      isPreviewOpen={isPreviewOpen}
                      onPlay={() => setActiveLessonNumber(lesson.lessonNumber)}
                      onTogglePreview={() =>
                        setPreviewLessonNumber((prev) =>
                          prev === lesson.lessonNumber ? null : lesson.lessonNumber
                        )
                      }
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};

interface LessonCardProps {
  lesson: PrimerLessonSpec;
  isDone: boolean;
  isCurrent: boolean;
  isPreviewOpen: boolean;
  onPlay: () => void;
  onTogglePreview: () => void;
}

const LessonCard: React.FC<LessonCardProps> = ({
  lesson,
  isDone,
  isCurrent,
  isPreviewOpen,
  onPlay,
  onTogglePreview,
}) => {
  return (
    <article
      data-testid={`primer-lesson-card-${lesson.lessonNumber}`}
      className={`flex flex-col justify-between rounded-2xl border-2 p-3.5 transition-shadow ${
        isCurrent
          ? 'border-amber-400 bg-[#FFF9EB] shadow-md'
          : isDone
            ? 'border-emerald-300 bg-emerald-50/40'
            : 'border-[#E6D3AF] bg-[#FDFBF6]'
      }`}
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
            Урок {lesson.lessonNumber}
          </span>
          <div className="flex items-center gap-1.5">
            {lesson.targetLetter && (
              <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg border border-rose-300 bg-rose-50 px-1.5 font-display text-sm font-black text-rose-700">
                {lesson.targetLetter}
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

        <h3 className="font-display text-base font-black leading-snug text-slate-900">
          {lesson.title}
        </h3>

        <p className="text-xs leading-relaxed text-slate-600 line-clamp-2">
          {lesson.goal}
        </p>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-500">
          <span>Букв: {lesson.unlockedLetters.length}/33</span>
          {lesson.words.length > 0 && (
            <span>· Слова: {lesson.words.slice(0, 2).join(', ')}</span>
          )}
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-[#EFE2C6] space-y-2">
        {lesson.isPilotPlayable ? (
          <button
            type="button"
            data-testid={`start-primer-lesson-${lesson.lessonNumber}`}
            onClick={onPlay}
            className="btn-toy w-full inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 font-display text-xs font-extrabold text-white border-b-2 border-sky-700 hover:bg-sky-600 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {isDone ? 'Повторить' : 'Играть'}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onTogglePreview}
              aria-expanded={isPreviewOpen}
              className="w-full inline-flex min-h-10 items-center justify-between gap-1 rounded-xl border border-[#DFC99B] bg-white px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:border-sky-300 cursor-pointer"
            >
              <span>План урока</span>
              {isPreviewOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {isPreviewOpen && (
              <div className="rounded-xl bg-white/95 border border-[#EFE2C6] p-2.5 text-[11px] text-slate-700 space-y-1.5">
                {lesson.syllables.length > 0 && (
                  <div>
                    <strong>Слоги:</strong> {lesson.syllables.join(', ')}
                  </div>
                )}
                {lesson.words.length > 0 && (
                  <div>
                    <strong>Слова:</strong> {lesson.words.join(', ')}
                  </div>
                )}
                {lesson.sentences.length > 0 && (
                  <div>
                    <strong>Фразы:</strong> {lesson.sentences.join(' ')}
                  </div>
                )}
                <div className="text-emerald-800">
                  <strong>Проверка:</strong> {lesson.verificationCheck}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </article>
  );
};
