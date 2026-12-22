import React, { useEffect, useMemo, useState } from 'react';
import { Volume2, Hand, CheckCircle2, ArrowRight } from 'lucide-react';
import { AUDITORY_TASKS, IllustrationKey } from '../../engine/curriculum';
import { getLevel0TasksForLesson, LessonNumber } from '../../engine/lessons';
import { getSyllableDotCount, LearnerState, orderItemsBySrs } from '../../engine/mastery';
import { StoryIllustration } from '../StoryIllustration';
import { scrollPageToTop } from '../../utils/scroll';
import { playUiChime, speakRussian } from '../../utils/speech';
import { nextPraisePhrase } from '../../utils/praise';
import { LessonProgressDots } from './LessonProgressDots';
import { LessonStepCompleteCard, LessonSubNav } from './LessonSubNav';

interface Level0HearingProps {
  state: LearnerState;
  soundEnabled: boolean;
  autoPlayIntro: boolean;
  selectedLesson?: LessonNumber;
  completedLessons?: LessonNumber[];
  hideSubNav?: boolean;
  onSelectLesson?: (lesson: LessonNumber) => void;
  onLessonComplete?: (lesson: LessonNumber) => void;
  onBackToLessons?: () => void;
  onAttempt: (params: { itemId: string; label: string; level: number; isCorrect: boolean; responseMs: number }) => void;
  onFinishMicroLesson: () => void;
}

interface UnifiedLevel0Task {
  id: string;
  itemIdForMastery: string;
  labelForMastery: string;
  isSyllableTask: boolean;
  promptAudio: string;
  promptText: string;
  word: string;
  options: Array<{
    id: string;
    label: string;
    audioText: string;
    iconKey: IllustrationKey;
    isCorrect: boolean;
  }>;
}

export const Level0Hearing: React.FC<Level0HearingProps> = ({
  state,
  soundEnabled,
  autoPlayIntro,
  selectedLesson,
  completedLessons: completedLessonsProp,
  hideSubNav = false,
  onSelectLesson,
  onLessonComplete,
  onBackToLessons,
  onAttempt,
  onFinishMicroLesson,
}) => {
  const orderedAllAuditory = useMemo(() => orderItemsBySrs(AUDITORY_TASKS, state), []);
  const [activeLesson, setActiveLesson] = useState<LessonNumber>(selectedLesson ?? 1);
  const [internalCompletedLessons, setInternalCompletedLessons] = useState<LessonNumber[]>([]);
  const completedLessons = completedLessonsProp ?? internalCompletedLessons;
  const [lessonFinished, setLessonFinished] = useState(false);

  const [taskIdx, setTaskIdx] = useState(0);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'retry'; text: string } | null>(null);
  const [claps, setClaps] = useState(0);
  const [startTime, setStartTime] = useState(() => Date.now());

  useEffect(() => {
    if (selectedLesson && selectedLesson !== activeLesson) {
      setActiveLesson(selectedLesson);
      setLessonFinished(false);
      setTaskIdx(0);
      setPreviewId(null);
      setSelectedId(null);
      setFeedback(null);
      setClaps(0);
      setStartTime(Date.now());
    }
  }, [selectedLesson]);

  const tasks: UnifiedLevel0Task[] = useMemo(() => {
    const { auditoryTasks, oddOneOutTasks } = getLevel0TasksForLesson(activeLesson, orderedAllAuditory);
    const mappedAud: UnifiedLevel0Task[] = auditoryTasks.map((t) => ({
      id: t.id,
      itemIdForMastery: t.id,
      labelForMastery: t.word,
      isSyllableTask: t.kind === 'syllable_count',
      promptAudio: t.promptAudio,
      promptText: t.promptText,
      word: t.word,
      options: t.options,
    }));
    const mappedOdd: UnifiedLevel0Task[] = oddOneOutTasks.map((o) => ({
      id: o.id,
      itemIdForMastery: o.id,
      labelForMastery: o.targetSound,
      isSyllableTask: false,
      promptAudio: o.promptAudio,
      promptText: o.promptText,
      word: o.targetSound,
      options: o.options.map((opt) => ({
        id: opt.id,
        label: opt.label,
        audioText: opt.audioText,
        iconKey: opt.iconKey,
        isCorrect: opt.isOdd,
      })),
    }));
    return [...mappedAud, ...mappedOdd];
  }, [activeLesson, orderedAllAuditory]);

  const task = tasks[taskIdx] ?? tasks[0];
  const isLast = taskIdx >= tasks.length - 1;
  const isSyllableTask = Boolean(task?.isSyllableTask);
  const optionGridClass =
    isSyllableTask || task?.options.length === 3
      ? 'grid-cols-3'
      : task && task.options.length === 4
        ? 'grid-cols-2 sm:grid-cols-4'
        : 'grid-cols-2 sm:grid-cols-3';

  const switchLesson = (lesson: LessonNumber) => {
    setActiveLesson(lesson);
    onSelectLesson?.(lesson);
    setLessonFinished(false);
    setTaskIdx(0);
    setPreviewId(null);
    setSelectedId(null);
    setFeedback(null);
    setClaps(0);
    setStartTime(Date.now());
    scrollPageToTop();
  };

  useEffect(() => {
    if (!autoPlayIntro || !soundEnabled || lessonFinished || !task?.promptAudio) return;
    const timer = window.setTimeout(() => {
      speakRussian(task.promptAudio, soundEnabled, 0.85, 'sentence');
    }, 350);
    return () => window.clearTimeout(timer);
  }, [task?.id, task?.promptAudio, activeLesson, autoPlayIntro, soundEnabled, lessonFinished]);

  const handleListen = () => {
    if (!task) return;
    speakRussian(task.promptAudio, soundEnabled, 0.85, 'sentence');
  };

  const handleClap = () => {
    playUiChime('tap');
    setClaps((prev) => (prev >= 5 ? 1 : prev + 1));
  };

  const handleChoose = (optId: string, isCorrect: boolean) => {
    if (!task) return;
    setSelectedId(optId);
    setPreviewId(optId);
    const elapsed = Date.now() - startTime;

    if (isCorrect) {
      playUiChime('success');
      speakRussian(nextPraisePhrase(), soundEnabled, 0.92, 'sentence');
      setFeedback({ kind: 'success', text: 'Верно!' });
      onAttempt({
        itemId: task.itemIdForMastery,
        label: task.labelForMastery,
        level: 0,
        isCorrect: true,
        responseMs: elapsed,
      });
    } else {
      playUiChime('gentle');
      speakRussian('Послушай ещё раз!', soundEnabled, 0.9, 'sentence');
      setFeedback({ kind: 'retry', text: 'Слушай ещё раз' });
      onAttempt({
        itemId: task.itemIdForMastery,
        label: task.labelForMastery,
        level: 0,
        isCorrect: false,
        responseMs: elapsed,
      });
    }
  };

  const handleNext = () => {
    if (isLast) {
      setInternalCompletedLessons((prev) => (prev.includes(activeLesson) ? prev : [...prev, activeLesson]));
      onLessonComplete?.(activeLesson);
      setLessonFinished(true);
      playUiChime('celebrate');
      scrollPageToTop();
      return;
    }
    setTaskIdx((i) => i + 1);
    setPreviewId(null);
    setSelectedId(null);
    setFeedback(null);
    setClaps(0);
    setStartTime(Date.now());
    scrollPageToTop();
  };

  return (
    <div className="space-y-3 sm:space-y-5" data-testid="level-0-stage">
      {!hideSubNav && (
        <LessonSubNav
          levelId={0}
          activeLesson={activeLesson}
          completedLessons={completedLessons}
          accent="sky"
          soundEnabled={soundEnabled}
          autoPlayIntro={autoPlayIntro}
          onSelectLesson={switchLesson}
        />
      )}

      {lessonFinished ? (
        <LessonStepCompleteCard
          levelId={0}
          lessonNumber={activeLesson}
          onNextLesson={activeLesson < 3 ? switchLesson : undefined}
          onBackToLessons={onBackToLessons}
          onFinishLevel={onFinishMicroLesson}
        />
      ) : (
        task && (
          <div className="hc-surface bg-gradient-to-b from-[#FFFDF9]/95 via-[#FDFBF6]/95 to-[#FBF5E6]/95 border-2 border-[#D4B47A] rounded-3xl p-4 sm:p-8 lg:p-9 max-w-5xl w-full mx-auto space-y-4 sm:space-y-6 shadow-[0_18px_48px_rgba(88,63,28,0.16)]">
            {/* Compact storybook ribbon inside the card */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EFE2C6]">
              <LessonProgressDots
                current={taskIdx + 1}
                total={tasks.length}
                accent="sky"
                label={`Задание ${taskIdx + 1} из ${tasks.length}`}
              />
              <button
                type="button"
                onClick={handleListen}
                aria-label="Послушать задание ещё раз"
                className="btn-toy inline-flex min-h-11 items-center gap-2 px-3.5 sm:px-4 py-2 rounded-2xl bg-sky-500 text-white font-display text-sm font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-5 h-5" />
                <span className="hidden sm:inline">Слушать задание</span>
                <span className="sm:hidden">Слушать</span>
              </button>
            </div>

            <div className="text-center max-w-2xl mx-auto space-y-2.5 sm:space-y-3">
              <h2 className="font-display text-xl sm:text-3xl font-black text-slate-900" style={{ textWrap: 'balance' }}>
                {task.promptText}
              </h2>

              {isSyllableTask && task.options[0] && (
                <div className="pt-1 flex flex-row sm:flex-col items-center justify-center gap-3">
                  <div className="w-24 sm:w-40 rounded-2xl sm:rounded-3xl border-2 border-[#DFC99B] bg-[#FFFDF8] p-1.5 sm:p-2 shadow-sm shrink-0">
                    <StoryIllustration
                      illustrationKey={task.options[0].iconKey}
                      alt={task.word}
                      className="w-full h-16 sm:h-24 rounded-xl sm:rounded-2xl"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                    <button
                      type="button"
                      onClick={handleClap}
                      aria-label={`Хлопнуть в ладоши. Хлопков: ${claps}`}
                      className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-100 border-2 border-b-4 border-amber-400 text-amber-950 font-display font-extrabold hover:bg-amber-200 cursor-pointer"
                    >
                      <Hand className="w-5 h-5 text-amber-700" />
                      Хлоп
                    </button>
                    <div className="flex items-center gap-1.5 min-h-[28px]" aria-live="polite" aria-label={`Хлопков: ${claps}`}>
                      {claps === 0 ? (
                        <span className="text-xs font-bold text-slate-500">Прохлопай</span>
                      ) : (
                        Array.from({ length: claps }).map((_, i) => (
                          <span
                            key={i}
                            className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-amber-400 border-2 border-amber-600 inline-block animate-card-pop"
                          />
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className={`grid gap-3 sm:gap-5 ${optionGridClass}`}>
              {task.options.map((opt) => {
                const isSelected = selectedId === opt.id;
                const isPreviewed = previewId === opt.id;
                const dotCount = isSyllableTask ? getSyllableDotCount(opt.label, opt.audioText) : 0;
                const matchesClap = isSyllableTask && claps > 0 && dotCount === claps;
                const borderStyle =
                  isSelected && opt.isCorrect
                    ? 'border-emerald-500 ring-2 ring-emerald-400/40 bg-emerald-50/80 animate-card-pop'
                    : isSelected && !opt.isCorrect
                      ? 'border-amber-400 bg-amber-50/80 animate-gentle-wobble'
                      : isPreviewed
                        ? 'border-sky-500 ring-2 ring-sky-300/50 bg-sky-50/50 -translate-y-0.5'
                        : matchesClap
                          ? 'border-amber-400 ring-2 ring-amber-300/60 bg-amber-50/60 -translate-y-0.5'
                          : 'border-[#DFC99B] hover:border-sky-400 bg-[#FFFDF8] hover:-translate-y-0.5';

                return (
                  <div
                    key={opt.id}
                    className={`hc-surface relative rounded-3xl border-2 border-b-4 transition-all shadow-sm overflow-hidden ${borderStyle}`}
                  >
                    <button
                      type="button"
                      onClick={() => handleChoose(opt.id, opt.isCorrect)}
                      aria-label={`Выбрать: ${opt.label}`}
                      className="w-full h-full p-2.5 sm:p-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 rounded-3xl"
                    >
                      {isSyllableTask ? (
                        <div
                          className="w-full h-28 sm:h-44 lg:h-52 rounded-2xl bg-gradient-to-b from-[#FFF8EB] to-[#EAF7FF] border border-[#E6D3AF] flex flex-col items-center justify-center gap-2 px-2 pb-4"
                          data-testid={`syllable-dots-${dotCount}`}
                        >
                          <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
                            {Array.from({ length: dotCount }).map((_, idx) => (
                              <span
                                key={idx}
                                className="w-7 h-7 sm:w-9 sm:h-9 lg:w-11 lg:h-11 rounded-full bg-amber-400 border-2 border-b-4 border-amber-600 shadow-xs inline-flex items-center justify-center text-amber-950"
                              >
                                <Hand className="w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5" />
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <StoryIllustration illustrationKey={opt.iconKey} alt={opt.label} className="w-full h-28 sm:h-44 lg:h-52 rounded-2xl" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewId(opt.id);
                        speakRussian(
                          opt.audioText,
                          soundEnabled,
                          0.82,
                          isSyllableTask ? 'sentence' : 'word'
                        );
                      }}
                      aria-label={`Послушать вариант: ${opt.label}`}
                      className="btn-toy absolute bottom-2.5 right-2.5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-sky-300 bg-[#FDFBF6]/95 text-sky-700 shadow-sm hover:bg-sky-50 cursor-pointer"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>
                );
              })}
            </div>

            {feedback && (
              <div
                role="status"
                className={`max-w-2xl mx-auto rounded-3xl border-2 px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
                  feedback.kind === 'success'
                    ? 'animate-card-pop bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'animate-gentle-wobble bg-amber-50 border-amber-300 text-amber-950'
                }`}
              >
                <div className="flex items-center gap-2.5 font-bold">
                  {feedback.kind === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />}
                  <span>{feedback.text}</span>
                </div>
                {feedback.kind === 'success' && (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isLast ? 'Готово' : 'Дальше'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
};
