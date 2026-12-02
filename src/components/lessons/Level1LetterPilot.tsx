import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Sparkles, Volume2 } from 'lucide-react';
import { LearnerState, LetterPilotProgress } from '../../engine/mastery';
import {
  PILOT_LETTER_IDS,
  PILOT_STAGE_TITLES,
  buildDetectiveTiles,
  buildDominoChoices,
  buildLetterQuizChoices,
  pilotContent,
  pilotGreetingText,
  pilotLetter,
  pilotTaskText,
  pilotTransitionText,
} from '../../engine/letterPilot';
import { scrollPageToTop } from '../../utils/scroll';
import {
  getLocalSpeechClipPath,
  playLocalSpeechSequence,
  playSoftChime,
  speakRussian,
  stopActiveSpeech,
} from '../../utils/speech';
import { StoryIllustration } from '../StoryIllustration';
import { LetterTraceCanvas } from './LetterTraceCanvas';

interface Level1LetterPilotProps {
  state: LearnerState;
  soundEnabled: boolean;
  autoPlayIntro: boolean;
  onAttempt: (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    errorPattern?: 'letter_name_trap' | 'mirror_confusion' | 'meaning_skip';
  }) => void;
  onUpdateLetterPilot: (progress: LetterPilotProgress) => void;
  onExitToMap: () => void;
}

const STAGE_HINTS = [
  'Послушай звук, обведи букву и найди её среди похожих.',
  'Найди слово, в котором живёт этот звук.',
  'Найди все такие буквы среди соседей.',
];

export const Level1LetterPilot: React.FC<Level1LetterPilotProps> = ({
  state,
  soundEnabled,
  autoPlayIntro,
  onAttempt,
  onUpdateLetterPilot,
  onExitToMap,
}) => {
  const progress = state.letterPilot;
  const safeLetterIndex = Math.min(Math.max(0, progress.letterIndex), PILOT_LETTER_IDS.length - 1);
  const letterId = PILOT_LETTER_IDS[safeLetterIndex];
  const letter = pilotLetter(letterId);
  const content = pilotContent(letterId);
  const stage = progress.stage;
  const trial = Math.min(2, Math.max(0, progress.trials));

  const [startTime, setStartTime] = useState(() => Date.now());
  const [quizStatus, setQuizStatus] = useState<'idle' | 'correct' | 'retry'>('idle');
  const [dominoSelected, setDominoSelected] = useState<string | null>(null);
  const [dominoStatus, setDominoStatus] = useState<'idle' | 'correct' | 'retry'>('idle');
  const [foundTiles, setFoundTiles] = useState<string[]>([]);
  const [wrongTile, setWrongTile] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<{
    title: string;
    text: string;
    button: string;
    pilotDone?: boolean;
  } | null>(null);
  const introTimerRef = useRef<number | null>(null);
  const taskText = letter ? pilotTaskText(letter, stage) : '';
  const taskPath = taskText ? getLocalSpeechClipPath(taskText, 'sentence') : null;

  const quizChoices = useMemo(
    () => (letter ? buildLetterQuizChoices(letter.id, trial) : []),
    [letter?.id, trial]
  );
  const dominoChoices = useMemo(
    () => (letter ? buildDominoChoices(letter.id, trial) : []),
    [letter?.id, trial]
  );
  const detectiveTiles = useMemo(
    () => (letter ? buildDetectiveTiles(letter.id, trial) : []),
    [letter?.id, trial]
  );

  useEffect(() => {
    setStartTime(Date.now());
    setQuizStatus('idle');
    setDominoSelected(null);
    setDominoStatus('idle');
    setFoundTiles([]);
    setWrongTile(null);
    scrollPageToTop();
  }, [letter?.id, stage, trial]);

  const cancelIntroAudio = () => {
    if (introTimerRef.current !== null) {
      window.clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
    stopActiveSpeech();
  };

  useEffect(() => {
    return () => {
      if (introTimerRef.current !== null) {
        window.clearTimeout(introTimerRef.current);
        introTimerRef.current = null;
      }
      stopActiveSpeech();
    };
  }, []);

  useEffect(() => {
    if (!autoPlayIntro || !soundEnabled || !letter || !taskPath || overlay) return;
    const greetingPath = getLocalSpeechClipPath(pilotGreetingText(state.childName), 'sentence');
    const transitionPath = getLocalSpeechClipPath(pilotTransitionText(letter, safeLetterIndex), 'sentence');
    const introPath = safeLetterIndex === 0 ? greetingPath : transitionPath;
    const paths = stage === 1
      ? [introPath, taskPath].filter((path): path is string => Boolean(path))
      : [taskPath];
    if (paths.length === 0) return;
    if (introTimerRef.current !== null) window.clearTimeout(introTimerRef.current);
    introTimerRef.current = window.setTimeout(() => {
      introTimerRef.current = null;
      void playLocalSpeechSequence(paths, soundEnabled);
    }, 350);
    return () => {
      if (introTimerRef.current !== null) {
        window.clearTimeout(introTimerRef.current);
        introTimerRef.current = null;
      }
    };
  }, [letter?.id, stage, overlay, autoPlayIntro, soundEnabled, state.childName, safeLetterIndex, taskPath]);

  if (!letter || !content) {
    return (
      <div className="rounded-3xl border-2 border-amber-200 bg-amber-50 p-6 text-sm font-semibold text-amber-900">
        Не удалось загрузить букву. Откройте уровень заново.
      </div>
    );
  }

  const reportAttempt = (isCorrect: boolean, errorPattern?: 'mirror_confusion' | 'meaning_skip') => {
    onAttempt({
      itemId: letter.id,
      label: letter.letter,
      level: 1,
      isCorrect,
      responseMs: Date.now() - startTime,
      errorPattern,
    });
  };

  const speakSound = () => {
    cancelIntroAudio();
    speakRussian(letter.soundCue, soundEnabled, 0.72, 'phoneme');
  };

  const playTaskAudio = () => {
    cancelIntroAudio();
    if (taskPath) {
      void playLocalSpeechSequence([taskPath], soundEnabled);
    } else {
      speakRussian(taskText, soundEnabled, 0.9, 'sentence');
    }
  };

  const advanceTrial = () => {
    playSoftChime('success', soundEnabled);
    speakRussian('Молодец! Верно!', soundEnabled, 0.9, 'sentence');

    if (trial + 1 < 3) {
      onUpdateLetterPilot({ ...progress, trials: trial + 1 });
      return;
    }

    if (stage < 3) {
      const nextStage = (stage + 1) as 1 | 2 | 3;
      onUpdateLetterPilot({
        ...progress,
        stage: nextStage,
        trials: 0,
        completedStages: Array.from(new Set([...progress.completedStages, stage])),
      });
      setOverlay({
        title: `Шаг ${stage} пройден!`,
        text: `Дальше — «${PILOT_STAGE_TITLES[nextStage - 1]}».`,
        button: 'Дальше',
      });
      return;
    }

    const masteredLetters = Array.from(new Set([...progress.masteredLetters, letter.id]));
    if (safeLetterIndex + 1 < PILOT_LETTER_IDS.length) {
      const nextLetter = pilotLetter(PILOT_LETTER_IDS[safeLetterIndex + 1]);
      onUpdateLetterPilot({
        ...progress,
        letterIndex: safeLetterIndex + 1,
        stage: 1,
        trials: 0,
        completedStages: [],
        masteredLetters,
      });
      setOverlay({
        title: `Буква ${letter.letter} освоена!`,
        text: nextLetter ? `Следующая буква — ${nextLetter.letter}.` : 'Гласные освоены!',
        button: 'Дальше',
      });
      return;
    }

    onUpdateLetterPilot({
      ...progress,
      masteredLetters,
      completedStages: Array.from(new Set([...progress.completedStages, 3])),
      trials: 3,
    });
    setOverlay({
      title: 'Гласные освоены!',
      text: 'Это пилот на 5 гласных. Согласные — следующий этап.',
      button: 'Вернуться на карту',
      pilotDone: true,
    });
  };

  const handleQuizSelect = (choice: string) => {
    if (quizStatus === 'correct') return;
    cancelIntroAudio();
    if (choice === letter.letter) {
      setQuizStatus('correct');
      reportAttempt(true);
      window.setTimeout(advanceTrial, 450);
    } else {
      setQuizStatus('retry');
      playSoftChime('gentle', soundEnabled);
      speakRussian('Послушай ещё раз!', soundEnabled, 0.9, 'sentence');
      reportAttempt(false, 'mirror_confusion');
    }
  };

  const handleDominoSelect = (label: string, isCorrect: boolean) => {
    if (dominoStatus === 'correct') return;
    cancelIntroAudio();
    setDominoSelected(label);
    if (isCorrect) {
      setDominoStatus('correct');
      reportAttempt(true);
      window.setTimeout(advanceTrial, 500);
    } else {
      setDominoStatus('retry');
      playSoftChime('gentle', soundEnabled);
      speakRussian('Послушай ещё раз!', soundEnabled, 0.9, 'sentence');
      reportAttempt(false, 'meaning_skip');
    }
  };

  const handleDetectiveTile = (tileId: string, isTarget: boolean) => {
    cancelIntroAudio();
    if (!isTarget) {
      setWrongTile(tileId);
      window.setTimeout(() => setWrongTile(null), 450);
      playSoftChime('gentle', soundEnabled);
      reportAttempt(false, 'mirror_confusion');
      return;
    }
    if (foundTiles.includes(tileId)) return;
    const next = [...foundTiles, tileId];
    setFoundTiles(next);
    playSoftChime('tap', soundEnabled);
    if (next.length >= 2) {
      reportAttempt(true);
      window.setTimeout(advanceTrial, 500);
    }
  };

  const completedStages = progress.completedStages;
  const masteredLetters = progress.masteredLetters;
  const pilotDone = PILOT_LETTER_IDS.every((id) => masteredLetters.includes(id));

  if (pilotDone && !overlay) {
    return (
      <div className="hc-surface mx-auto max-w-2xl rounded-3xl border-2 border-emerald-300 bg-white/95 p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="mt-4 font-display text-3xl font-black text-slate-900">
          Гласные освоены!
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Ты прошёл все пять гласных: А, О, У, Ы, И. Это пилотная часть уровня 1.
          Согласные — следующий этап.
        </p>
        <div className="mt-4 flex justify-center gap-2 text-2xl font-black text-rose-600">
          {PILOT_LETTER_IDS.map((id) => pilotLetter(id)?.letter).join(' · ')}
        </div>
        <button
          type="button"
          onClick={onExitToMap}
          className="btn-toy mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-display font-extrabold text-white border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
        >
          Вернуться на карту
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="level-1-letter-pilot">
      <section className="hc-surface overflow-hidden rounded-3xl border-2 border-rose-200 bg-white/95 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-rose-700">
              <Sparkles className="h-3.5 w-3.5" />
              Пилот: 5 гласных
            </div>
            <h1 className="mt-2 font-display text-3xl font-black text-slate-900">
              Буква {letter.letter}
            </h1>
            <p className="mt-1 text-sm font-semibold text-slate-600">
              {PILOT_STAGE_TITLES[stage - 1]} · попытка {trial + 1} из 3
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2" aria-label="Гласные">
            {PILOT_LETTER_IDS.map((id, index) => {
              const item = pilotLetter(id);
              if (!item) return null;
              const isCurrent = index === safeLetterIndex;
              const isMastered = masteredLetters.includes(id);
              return (
                <span
                  key={id}
                  className={`inline-flex h-10 min-w-10 items-center justify-center rounded-xl border-2 px-2 font-display text-lg font-black ${
                    isCurrent
                      ? 'border-rose-500 bg-rose-500 text-white'
                      : isMastered
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-slate-50 text-slate-400'
                  }`}
                  title={isMastered ? 'Освоена' : isCurrent ? 'Сейчас' : 'Впереди'}
                >
                  {item.letter}
                  {isMastered && <Check className="ml-0.5 h-3 w-3" />}
                </span>
              );
            })}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          {PILOT_STAGE_TITLES.map((title, index) => {
            const number = (index + 1) as 1 | 2 | 3;
            const done = completedStages.includes(number);
            const current = stage === number;
            return (
              <div
                key={title}
                className={`rounded-2xl border-2 px-2 py-2.5 text-center ${
                  current
                    ? 'border-rose-400 bg-rose-50 text-rose-900'
                    : done
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-slate-50 text-slate-400'
                }`}
              >
                <div className="text-[10px] font-extrabold uppercase tracking-wide">
                  Шаг {number}
                </div>
                <div className="font-display text-xs font-black sm:text-sm">{title}</div>
                {done && <CheckCircle2 className="mx-auto mt-0.5 h-3.5 w-3.5" />}
              </div>
            );
          })}
        </div>
      </section>

      <section className="hc-surface mx-auto max-w-4xl rounded-3xl border-2 border-sky-200 bg-white/95 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wide text-sky-700">
              {PILOT_STAGE_TITLES[stage - 1]}
            </div>
            <h2 className="mt-1 font-display text-xl font-black text-slate-900 sm:text-2xl">
              {stage === 1 && `Найди букву ${letter.letter}`}
              {stage === 2 && `Найди слово, где живёт звук ${letter.soundCue}`}
              {stage === 3 && `Найди все буквы ${letter.letter}`}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{STAGE_HINTS[stage - 1]}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={playTaskAudio}
              className="btn-toy inline-flex items-center gap-2 rounded-2xl border-2 border-b-4 border-violet-200 bg-violet-50 px-4 py-2.5 font-display text-sm font-extrabold text-violet-900 hover:bg-violet-100 cursor-pointer"
            >
              <Volume2 className="h-5 w-5 text-violet-600" />
              Задание
            </button>
            <button
              type="button"
              onClick={speakSound}
              className="btn-toy inline-flex items-center gap-2 rounded-2xl border-2 border-b-4 border-sky-200 bg-sky-50 px-4 py-2.5 font-display text-sm font-extrabold text-sky-900 hover:bg-sky-100 cursor-pointer"
            >
              <Volume2 className="h-5 w-5 text-sky-600" />
              Слушать звук
            </button>
          </div>
        </div>

        {stage === 1 && (
          <div className="mt-6 grid gap-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div className="space-y-3">
              <div className="flex h-28 w-28 items-center justify-center rounded-3xl border-2 border-b-4 border-rose-300 bg-rose-50 font-display text-6xl font-black text-rose-600">
                {letter.letter}
              </div>
              <LetterTraceCanvas unit={letter} soundEnabled={soundEnabled} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              {quizChoices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => handleQuizSelect(choice)}
                  className={`btn-toy flex aspect-square items-center justify-center rounded-3xl border-2 border-b-4 font-display text-5xl font-black transition-colors cursor-pointer ${
                    quizStatus === 'correct' && choice === letter.letter
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                      : quizStatus === 'retry' && choice === letter.letter
                        ? 'border-amber-400 bg-amber-50 text-amber-800'
                        : 'border-sky-200 bg-white text-sky-900 hover:border-sky-400'
                  }`}
                >
                  {choice}
                </button>
              ))}
              {quizStatus === 'retry' && (
                <p className="col-span-3 text-center text-sm font-bold text-amber-700">
                  Послушай звук ещё раз и выбери букву.
                </p>
              )}
            </div>
          </div>
        )}

        {stage === 2 && (
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {dominoChoices.map(({ word, isCorrect }) => {
              const selected = dominoSelected === word.label;
              return (
                <button
                  key={word.label}
                  type="button"
                  onClick={() => handleDominoSelect(word.label, isCorrect)}
                  className={`rounded-3xl border-2 border-b-4 p-3 text-left transition-colors cursor-pointer ${
                    selected && isCorrect
                      ? 'border-emerald-500 bg-emerald-50'
                      : selected
                        ? 'border-amber-400 bg-amber-50'
                        : 'border-sky-200 bg-white hover:border-sky-400'
                  }`}
                >
                  {word.iconKey ? (
                    <StoryIllustration
                      illustrationKey={word.iconKey}
                      alt={word.label}
                      className="h-32 w-full"
                    />
                  ) : (
                    <div className="flex h-32 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-amber-50 to-sky-50 text-6xl">
                      <span aria-hidden="true">{word.emoji}</span>
                    </div>
                  )}
                  <div className="mt-2 text-center font-display text-lg font-black text-slate-900">
                    {word.label}
                  </div>
                </button>
              );
            })}
            {dominoStatus === 'retry' && (
              <p className="sm:col-span-3 text-center text-sm font-bold text-amber-700">
                Это слово не подходит. Послушай звук и попробуй ещё раз.
              </p>
            )}
          </div>
        )}

        {stage === 3 && (
          <div className="mt-6">
            <div className="mx-auto grid max-w-2xl grid-cols-3 gap-3">
              {detectiveTiles.map((tile) => {
                const found = foundTiles.includes(tile.id);
                const wrong = wrongTile === tile.id;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => handleDetectiveTile(tile.id, tile.isTarget)}
                    className={`btn-toy flex aspect-square items-center justify-center rounded-3xl border-2 border-b-4 font-display text-5xl font-black transition-colors cursor-pointer ${
                      found
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                        : wrong
                          ? 'border-amber-400 bg-amber-50 text-amber-800'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-sky-400'
                    }`}
                  >
                    {tile.letter}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-center text-xs font-bold text-slate-500">
              Найдено: {foundTiles.length} из 2
            </p>
          </div>
        )}
      </section>

      {overlay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4">
          <div className="animate-card-pop w-full max-w-md rounded-3xl border-2 border-emerald-300 bg-white p-6 text-center shadow-xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-black text-slate-900">{overlay.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{overlay.text}</p>
            <button
              type="button"
              onClick={() => {
                if (overlay.pilotDone) {
                  onExitToMap();
                  return;
                }
                setOverlay(null);
                setStartTime(Date.now());
                scrollPageToTop();
              }}
              className="btn-toy mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-display font-extrabold text-white border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
            >
              {overlay.button}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
