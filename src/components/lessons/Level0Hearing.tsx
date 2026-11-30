import React, { useMemo, useState } from 'react';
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

  const handleListen = () => {
    speakRussian(task.promptAudio, soundEnabled, 0.85);
  };

  const handleClap = () => {
    playSoftChime('tap', soundEnabled);
    setClaps((prev) => prev + 1);
  };

  const handleChoose = (optId: string, isCorrect: boolean, audioText: string) => {
    setSelectedId(optId);
    const elapsed = Date.now() - startTime;
    speakRussian(audioText, soundEnabled, 0.85);

    if (isCorrect) {
      playSoftChime('success', soundEnabled);
      setFeedback({ kind: 'success', text: 'Верно! Ты отлично слышишь звуки.' });
      onAttempt({
        itemId: task.id,
        label: task.word,
        level: 0,
        isCorrect: true,
        responseMs: elapsed,
      });
    } else {
      playSoftChime('gentle', soundEnabled);
      setFeedback({ kind: 'retry', text: 'Послушай ещё раз начало слова — попробуй другую картинку.' });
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
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="text-sm text-slate-500 font-mono-num">
          Задание {taskIdx + 1} из {AUDITORY_TASKS.length} · Уровень 0: Фонематический слух
        </div>
        <button
          type="button"
          onClick={handleListen}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-sky-600 text-white font-semibold hover:bg-sky-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Volume2 className="w-5 h-5" />
          Послушать задание
        </button>
      </div>

      <div className="text-center max-w-2xl mx-auto space-y-4">
        <h2 className="text-2xl sm:text-3xl font-bold text-slate-900" style={{ textWrap: 'balance' }}>
          {task.promptText}
        </h2>
        <p className="text-slate-600 text-base">
          Нажимай на картинки, чтобы услышать слова, и выбери правильный ответ.
        </p>

        {task.kind === 'syllable_count' && (
          <div className="pt-2 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={handleClap}
              className="inline-flex items-center gap-3 px-6 py-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 transition-colors cursor-pointer"
            >
              <Hand className="w-5 h-5 text-amber-700" />
              Хлопнуть в ладоши ({claps})
            </button>
            <span className="text-xs text-slate-500">Хлопни на каждую часть слова: «ЛИ» — «МОН»</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 max-w-4xl mx-auto">
        {task.options.map((opt) => {
          const isSelected = selectedId === opt.id;
          const borderStyle =
            isSelected && opt.isCorrect
              ? 'border-emerald-600 ring-2 ring-emerald-500/20 bg-emerald-50/40'
              : isSelected && !opt.isCorrect
                ? 'border-amber-500 bg-amber-50/40'
                : 'border-slate-200 hover:border-sky-400 bg-white';

          return (
            <div
              key={opt.id}
              className={`hc-surface rounded-2xl border p-4 transition-all flex flex-col gap-3 ${borderStyle}`}
            >
              <button
                type="button"
                onClick={() => handleChoose(opt.id, opt.isCorrect, opt.audioText)}
                aria-label={`Выбрать ${opt.label}`}
                className="w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 rounded-xl"
              >
                <StoryIllustration illustrationKey={opt.iconKey} alt={opt.label} className="w-full h-36" />
              </button>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleChoose(opt.id, opt.isCorrect, opt.audioText)}
                  className="text-lg font-bold text-slate-900 hover:text-sky-700 cursor-pointer text-left"
                >
                  {opt.label}
                </button>
                <button
                  type="button"
                  onClick={() => speakRussian(opt.audioText, soundEnabled, 0.82)}
                  aria-label={`Послушать слово ${opt.label}`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 text-xs font-semibold cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                  Послушать
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {feedback && (
        <div
          role="status"
          className={`max-w-2xl mx-auto rounded-xl border px-5 py-4 flex flex-wrap items-center justify-between gap-4 ${
            feedback.kind === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-center gap-3 font-medium">
            {feedback.kind === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
          {feedback.kind === 'success' && (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 text-white font-semibold hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isLast ? 'Завершить мини-урок' : 'Дальше'}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
