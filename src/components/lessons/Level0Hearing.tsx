import React, { useEffect, useMemo, useState } from 'react';
import { Volume2, Hand, CheckCircle2, ArrowRight, Check } from 'lucide-react';
import { AUDITORY_TASKS, IllustrationKey } from '../../engine/curriculum';
import { getLevel0TasksForLesson, LessonNumber } from '../../engine/lessons';
import { getSyllableDotCount, LearnerState, orderItemsBySrs } from '../../engine/mastery';
import { StoryIllustration } from '../StoryIllustration';
import { scrollPageToTop } from '../../utils/scroll';
import { playSoftChime, speakRussian } from '../../utils/speech';
import { LessonStepCompleteCard, LessonSubNav } from './LessonSubNav';

interface Level0HearingProps {
  state: LearnerState;
  soundEnabled: boolean;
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
  onAttempt,
  onFinishMicroLesson,
}) => {
  const orderedAllAuditory = useMemo(() => orderItemsBySrs(AUDITORY_TASKS, state), []);
  const [activeLesson, setActiveLesson] = useState<LessonNumber>(1);
  const [completedLessons, setCompletedLessons] = useState<LessonNumber[]>([]);
  const [lessonFinished, setLessonFinished] = useState(false);

  const [taskIdx, setTaskIdx] = useState(0);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'retry'; text: string } | null>(null);
  const [claps, setClaps] = useState(0);
  const [startTime, setStartTime] = useState(() => Date.now());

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

  useEffect(() => {
    if (!task || lessonFinished) return;
    const timer = window.setTimeout(() => {
      speakRussian(task.promptAudio, soundEnabled, 0.85, 'sentence');
    }, 300);
    return () => window.clearTimeout(timer);
  }, [task?.id, task?.promptAudio, soundEnabled, lessonFinished]);

  const switchLesson = (lesson: LessonNumber) => {
    setActiveLesson(lesson);
    setLessonFinished(false);
    setTaskIdx(0);
    setPreviewId(null);
    setSelectedId(null);
    setFeedback(null);
    setClaps(0);
    setStartTime(Date.now());
    scrollPageToTop();
  };

  const handleListen = () => {
    if (!task) return;
    speakRussian(task.promptAudio, soundEnabled, 0.85, 'sentence');
  };

  const handleClap = () => {
    playSoftChime('tap', soundEnabled);
    setClaps((prev) => (prev >= 5 ? 1 : prev + 1));
  };

  const handleChoose = (optId: string, isCorrect: boolean) => {
    if (!task) return;
    setSelectedId(optId);
    setPreviewId(optId);
    const elapsed = Date.now() - startTime;

    if (isCorrect) {
      playSoftChime('success', soundEnabled);
      speakRussian('Молодец! Верно!', soundEnabled, 0.9, 'sentence');
      setFeedback({ kind: 'success', text: 'Верно!' });
      onAttempt({
        itemId: task.itemIdForMastery,
        label: task.labelForMastery,
        level: 0,
        isCorrect: true,
        responseMs: elapsed,
      });
    } else {
      playSoftChime('gentle', soundEnabled);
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

  const handleCardTap = (optId: string, isCorrect: boolean, audioText: string) => {
    if (previewId === optId && feedback?.kind !== 'success') {
      handleChoose(optId, isCorrect);
      return;
    }
    setPreviewId(optId);
    speakRussian(audioText, soundEnabled, 0.82, 'word');
  };

  const handleNext = () => {
    if (isLast) {
      setCompletedLessons((prev) => (prev.includes(activeLesson) ? prev : [...prev, activeLesson]));
      setLessonFinished(true);
      playSoftChime('celebrate', soundEnabled);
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
    <div className="space-y-6" data-testid="level-0-stage">
      <LessonSubNav
        levelId={0}
        activeLesson={activeLesson}
        completedLessons={completedLessons}
        accent="sky"
        onSelectLesson={switchLesson}
      />

      {lessonFinished ? (
        <LessonStepCompleteCard
          levelId={0}
          lessonNumber={activeLesson}
          onNextLesson={activeLesson < 3 ? switchLesson : undefined}
          onFinishLevel={onFinishMicroLesson}
        />
      ) : (
        task && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-sky-200/80 pb-4">
              <div
                aria-label={`Задание ${taskIdx + 1} из ${tasks.length}`}
                className="text-lg text-slate-600 font-mono-num font-semibold"
              >
                {taskIdx + 1} / {tasks.length}
              </div>
              <button
                type="button"
                onClick={handleListen}
                aria-label="Послушать задание ещё раз"
                className="btn-toy inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-sky-500 text-white font-display font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-5 h-5" />
                Слушать задание
              </button>
            </div>

            <div className="text-center max-w-2xl mx-auto space-y-4">
              <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900" style={{ textWrap: 'balance' }}>
                {task.promptText}
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-slate-500">
                Нажми на картинку, чтобы послушать — а потом на галочку
              </p>

              {isSyllableTask && task.options[0] && (
                <div className="pt-2 flex flex-col items-center gap-3">
                  <div className="w-40 rounded-3xl border-2 border-sky-200 bg-white p-2.5 shadow-sm">
                    <StoryIllustration
                      illustrationKey={task.options[0].iconKey}
                      alt={task.word}
                      className="w-full h-24 rounded-2xl"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleClap}
                      aria-label={`Хлопнуть в ладоши. Хлопков: ${claps}`}
                      className="btn-toy inline-flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-amber-100 border-2 border-b-4 border-amber-400 text-amber-950 font-display font-extrabold hover:bg-amber-200 cursor-pointer"
                    >
                      <Hand className="w-5 h-5 text-amber-700" />
                      Хлоп
                    </button>
                    <div className="flex items-center gap-1.5 min-h-[28px]" aria-live="polite" aria-label={`Хлопков: ${claps}`}>
                      {claps === 0 ? (
                        <span className="text-xs font-bold text-slate-400">Прохлопай слово</span>
                      ) : (
                        Array.from({ length: claps }).map((_, i) => (
                          <span
                            key={i}
                            className="w-5 h-5 rounded-full bg-amber-400 border-2 border-amber-600 inline-block animate-card-pop"
                          />
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 max-w-4xl mx-auto">
              {task.options.map((opt) => {
                const isSelected = selectedId === opt.id;
                const isPreviewed = previewId === opt.id;
                const dotCount = isSyllableTask ? getSyllableDotCount(opt.label, opt.audioText) : 0;
                const matchesClap = isSyllableTask && claps > 0 && dotCount === claps;
                const borderStyle =
                  isSelected && opt.isCorrect
                    ? 'border-emerald-500 ring-2 ring-emerald-400/40 bg-emerald-50/75 animate-card-pop'
                    : isSelected && !opt.isCorrect
                      ? 'border-amber-400 bg-amber-50/75 animate-gentle-wobble'
                      : isPreviewed
                        ? 'border-sky-500 ring-2 ring-sky-300/50 bg-sky-50/40 -translate-y-0.5'
                        : matchesClap
                          ? 'border-amber-400 ring-2 ring-amber-300/60 bg-amber-50/50 -translate-y-0.5'
                          : 'border-sky-200 hover:border-sky-400 bg-white/95 hover:-translate-y-0.5';

                return (
                  <div
                    key={opt.id}
                    className={`hc-surface rounded-3xl border-2 border-b-4 p-4 transition-all flex flex-col gap-3 shadow-sm ${borderStyle}`}
                  >
                    <button
                      type="button"
                      onClick={() => handleCardTap(opt.id, opt.isCorrect, opt.audioText)}
                      aria-label={`Послушать: ${opt.label}`}
                      className="w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 rounded-2xl overflow-hidden"
                    >
                      {isSyllableTask ? (
                        <div
                          className="w-full h-36 rounded-2xl bg-gradient-to-b from-amber-50 to-sky-50 border border-amber-200/80 flex flex-col items-center justify-center gap-3 px-3"
                          data-testid={`syllable-dots-${dotCount}`}
                        >
                          <div className="flex items-center justify-center gap-2.5">
                            {Array.from({ length: dotCount }).map((_, idx) => (
                              <span
                                key={idx}
                                className="w-9 h-9 rounded-full bg-amber-400 border-2 border-b-4 border-amber-600 shadow-xs inline-flex items-center justify-center text-amber-950"
                              >
                                <Hand className="w-4 h-4" />
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <StoryIllustration illustrationKey={opt.iconKey} alt={opt.label} className="w-full h-40" />
                      )}
                    </button>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewId(opt.id);
                          speakRussian(
                            opt.audioText,
                            soundEnabled,
                            0.82,
                            isSyllableTask ? 'sentence' : 'word'
                          );
                        }}
                        aria-label={`Послушать вариант: ${opt.label}`}
                        className="btn-toy inline-flex min-h-11 items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-sky-100 text-sky-900 border-b-2 border-sky-300 hover:bg-sky-200 text-xs font-extrabold cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                        Слушать
                      </button>

                      <button
                        type="button"
                        onClick={() => handleChoose(opt.id, opt.isCorrect)}
                        aria-label={`Выбрать ${opt.label}`}
                        className={`btn-toy flex-1 min-h-11 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl font-display font-extrabold text-sm border-b-4 cursor-pointer ${
                          isPreviewed
                            ? 'bg-emerald-500 text-white border-emerald-700 hover:bg-emerald-600'
                            : 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                        Выбрать
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {feedback && (
              <div
                role="status"
                className={`max-w-2xl mx-auto rounded-3xl border-2 px-5 py-4 flex flex-wrap items-center justify-between gap-4 ${
                  feedback.kind === 'success'
                    ? 'animate-card-pop bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'animate-gentle-wobble bg-amber-50 border-amber-300 text-amber-950'
                }`}
              >
                <div className="flex items-center gap-3 font-semibold">
                  {feedback.kind === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />}
                  <span>{feedback.text}</span>
                </div>
                {feedback.kind === 'success' && (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="btn-toy inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer whitespace-nowrap shrink-0"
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
