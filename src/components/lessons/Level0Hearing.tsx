import React, { useEffect, useMemo, useState } from 'react';
import { Volume2, Hand, CheckCircle2, ArrowRight } from 'lucide-react';
import { AUDITORY_TASKS } from '../../engine/curriculum';
import { LearnerState, orderItemsBySrs } from '../../engine/mastery';
import { StoryIllustration } from '../StoryIllustration';
import { playSoftChime, speakRussian } from '../../utils/speech';

interface Level0HearingProps {
  state: LearnerState;
  soundEnabled: boolean;
  onAttempt: (params: { itemId: string; label: string; level: number; isCorrect: boolean; responseMs: number }) => void;
  onFinishMicroLesson: () => void;
}

export const Level0Hearing: React.FC<Level0HearingProps> = ({
  state,
  soundEnabled,
  onAttempt,
  onFinishMicroLesson,
}) => {
  const orderedTasks = useMemo(() => orderItemsBySrs(AUDITORY_TASKS, state), []);
  const [taskIdx, setTaskIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'retry'; text: string } | null>(null);
  const [claps, setClaps] = useState(0);
  const [startTime, setStartTime] = useState(() => Date.now());

  const task = orderedTasks[taskIdx] ?? AUDITORY_TASKS[0];
  const isLast = taskIdx === orderedTasks.length - 1;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      speakRussian(task.promptAudio, soundEnabled, 0.85, 'sentence');
    }, 300);
    return () => window.clearTimeout(timer);
  }, [task.id, task.promptAudio, soundEnabled]);

  const handleListen = () => {
    speakRussian(task.promptAudio, soundEnabled, 0.85, 'sentence');
  };

  const handleClap = () => {
    playSoftChime('tap', soundEnabled);
    setClaps((prev) => prev + 1);
  };

  const handleChoose = (optId: string, isCorrect: boolean, audioText: string) => {
    setSelectedId(optId);
    const elapsed = Date.now() - startTime;
    speakRussian(audioText, soundEnabled, 0.85, 'word');

    if (isCorrect) {
      playSoftChime('success', soundEnabled);
      setFeedback({ kind: 'success', text: 'Верно!' });
      onAttempt({
        itemId: task.id,
        label: task.word,
        level: 0,
        isCorrect: true,
        responseMs: elapsed,
      });
    } else {
      playSoftChime('gentle', soundEnabled);
      setFeedback({ kind: 'retry', text: 'Слушай ещё раз' });
      onAttempt({
        itemId: task.id,
        label: task.word,
        level: 0,
        isCorrect: false,
        responseMs: elapsed,
      });
    }
  };

  const handleNext = () => {
    if (isLast) {
      onFinishMicroLesson();
      return;
    }
    setTaskIdx((i) => i + 1);
    setSelectedId(null);
    setFeedback(null);
    setClaps(0);
    setStartTime(Date.now());
  };

  return (
    <div className="space-y-8" data-testid="level-0-stage">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-sky-200/80 pb-4">
        <div
          aria-label={`Задание ${taskIdx + 1} из ${AUDITORY_TASKS.length}`}
          className="text-lg text-slate-600 font-mono-num font-semibold"
        >
          {taskIdx + 1} / {AUDITORY_TASKS.length}
        </div>
        <button
          type="button"
          onClick={handleListen}
          aria-label="Послушать задание ещё раз"
          className="btn-toy inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-sky-500 text-white font-display font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Volume2 className="w-5 h-5" />
          Слушать
        </button>
      </div>

      <div className="text-center max-w-2xl mx-auto space-y-4">
        <h2 className="font-display text-2xl sm:text-3xl font-black text-slate-900" style={{ textWrap: 'balance' }}>
          {task.promptText}
        </h2>

        {task.kind === 'syllable_count' && (
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleClap}
              aria-label={`Хлопнуть в ладоши. Хлопков: ${claps}`}
              className="btn-toy inline-flex items-center gap-3 px-6 py-3.5 rounded-2xl bg-amber-100 border-2 border-b-4 border-amber-400 text-amber-950 font-display font-extrabold hover:bg-amber-200 cursor-pointer"
            >
              <Hand className="w-5 h-5 text-amber-700" />
              Хлоп
            </button>
            <span aria-live="polite" className="font-mono-num text-2xl font-black text-amber-800">
              {claps}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 max-w-4xl mx-auto">
        {task.options.map((opt) => {
          const isSelected = selectedId === opt.id;
          const borderStyle =
            isSelected && opt.isCorrect
              ? 'border-emerald-500 ring-2 ring-emerald-400/30 bg-emerald-50/70 animate-card-pop'
              : isSelected && !opt.isCorrect
                ? 'border-amber-400 bg-amber-50/70 animate-gentle-wobble'
                : 'border-sky-200 hover:border-sky-400 bg-white/95 hover:-translate-y-0.5';

          return (
            <div
              key={opt.id}
              className={`hc-surface rounded-3xl border-2 border-b-4 p-4 transition-all flex flex-col gap-3 shadow-sm ${borderStyle}`}
            >
              <button
                type="button"
                onClick={() => handleChoose(opt.id, opt.isCorrect, opt.audioText)}
                aria-label={`Выбрать ${opt.label}`}
                className="w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 rounded-2xl overflow-hidden"
              >
                <StoryIllustration illustrationKey={opt.iconKey} alt={opt.label} className="w-full h-36" />
              </button>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleChoose(opt.id, opt.isCorrect, opt.audioText)}
                  className="font-display text-xl font-extrabold text-slate-900 hover:text-sky-700 cursor-pointer text-left"
                >
                  {opt.label}
                </button>
                <button
                  type="button"
                  onClick={() => speakRussian(opt.audioText, soundEnabled, 0.82, 'word')}
                  aria-label={`Послушать слово ${opt.label}`}
                  className="btn-toy inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-100 text-sky-900 border-b-2 border-sky-300 hover:bg-sky-200 text-xs font-bold cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                  Слушать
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
  );
};
