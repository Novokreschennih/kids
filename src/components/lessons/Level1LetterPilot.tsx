import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Sparkles, Star, Volume2 } from 'lucide-react';
import { CHILD_GREETING_TEMPLATE } from '../../engine/lessons';
import { LearnerState, LetterPilotProgress } from '../../engine/mastery';
import {
  PILOT_LETTER_IDS,
  PILOT_STAGE_TITLES,
  buildDetectiveTiles,
  buildDominoChoices,
  buildLetterQuizChoices,
  pilotContent,
  pilotLetter,
  pilotTaskText,
  pilotTransitionText,
} from '../../engine/letterPilot';
import { scrollPageToTop } from '../../utils/scroll';
import {
  getLocalSpeechClipPath,
  playLocalSpeechSequence,
  playUiChime,
  speakRussian,
  stopActiveSpeech,
} from '../../utils/speech';
import { nextPraisePhrase } from '../../utils/praise';
import { StoryIllustration } from '../StoryIllustration';
import { ConceptHint } from '../ConceptHint';
import { LEVEL_CONCEPTS } from '../../engine/concepts';
import { LessonProgressDots } from './LessonProgressDots';
import { LetterTraceCanvas } from './LetterTraceCanvas';

interface Level1LetterPilotProps {
  state: LearnerState;
  soundEnabled: boolean;
  autoPlayIntro: boolean;
  hideHeaderOverview?: boolean;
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
  onBackToLessons?: () => void;
  onOpenConsonants?: () => void;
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
  hideHeaderOverview = false,
  onAttempt,
  onUpdateLetterPilot,
  onExitToMap,
  onBackToLessons,
  onOpenConsonants,
}) => {
  const progress = state.letterPilot;
  const safeLetterIndex = Math.min(Math.max(0, progress.letterIndex), PILOT_LETTER_IDS.length - 1);
  const letterId = PILOT_LETTER_IDS[safeLetterIndex];
  const letter = pilotLetter(letterId);
  const content = pilotContent(letterId);
  const stage = progress.stage;
  const trial = Math.min(2, Math.max(0, progress.trials));

  const [startTime, setStartTime] = useState(() => Date.now());
  const [tracedCurrent, setTracedCurrent] = useState(false);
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
    setTracedCurrent(false);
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
    // Only the short letter greeting/transition may start on its own.
    // Task audio mentions the target sound or word and must wait for a tap.
    if (stage !== 1 || !autoPlayIntro || !soundEnabled || !letter || overlay) return;
    const greetingPath = getLocalSpeechClipPath(CHILD_GREETING_TEMPLATE, 'sentence');
    const transitionPath = getLocalSpeechClipPath(pilotTransitionText(letter, safeLetterIndex), 'sentence');
    const introPath = safeLetterIndex === 0 ? greetingPath : transitionPath;
    if (!introPath) return;
    if (introTimerRef.current !== null) window.clearTimeout(introTimerRef.current);
    introTimerRef.current = window.setTimeout(() => {
      introTimerRef.current = null;
      void playLocalSpeechSequence([introPath], soundEnabled);
    }, 350);
    return () => {
      if (introTimerRef.current !== null) {
        window.clearTimeout(introTimerRef.current);
        introTimerRef.current = null;
      }
    };
  }, [letter?.id, stage, overlay, autoPlayIntro, soundEnabled, safeLetterIndex]);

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
    playUiChime('success');
    speakRussian(nextPraisePhrase(), soundEnabled, 0.92, 'sentence');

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
      playUiChime('gentle');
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
      playUiChime('gentle');
      speakRussian('Послушай ещё раз!', soundEnabled, 0.9, 'sentence');
      reportAttempt(false, 'meaning_skip');
    }
  };

  const handleDetectiveTile = (tileId: string, isTarget: boolean) => {
    cancelIntroAudio();
    if (!isTarget) {
      setWrongTile(tileId);
      window.setTimeout(() => setWrongTile(null), 450);
      playUiChime('gentle');
      reportAttempt(false, 'mirror_confusion');
      return;
    }
    if (foundTiles.includes(tileId)) return;
    const next = [...foundTiles, tileId];
    setFoundTiles(next);
    playUiChime('tap');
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
      <div className="hc-surface mx-auto max-w-2xl rounded-3xl border-2 border-[#DFC99B] bg-gradient-to-b from-[#FFF8EB] via-[#FDFBF6] to-[#ECFDF5] p-6 text-center shadow-md sm:p-8">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-100 border-2 border-emerald-300 text-emerald-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="mt-4 font-display text-3xl font-black text-slate-900">
          Гласные освоены!
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Ты прошёл все пять гласных: А, О, У, Ы, И.
        </p>
        <div className="mt-4 flex justify-center gap-2 text-2xl font-black text-rose-600">
          {PILOT_LETTER_IDS.map((id) => pilotLetter(id)?.letter).join(' · ')}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {onOpenConsonants && (
            <button
              type="button"
              data-testid="pilot-open-consonants-btn"
              onClick={onOpenConsonants}
              className="btn-toy inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-sky-500 px-5 py-3 font-display font-extrabold text-white border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
            >
              Перейти к букварю с Умкой
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
          {onBackToLessons && (
            <button
              type="button"
              onClick={onBackToLessons}
              className="btn-toy inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border-2 border-b-4 border-[#DEC79F] bg-[#FDFBF6] px-5 py-3 font-display font-extrabold text-slate-800 hover:bg-[#FFF8EB] cursor-pointer"
            >
              К урокам
            </button>
          )}
          <button
            type="button"
            onClick={onExitToMap}
            className="btn-toy inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 font-display font-extrabold text-white border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
          >
            Вернуться на карту
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 sm:space-y-5" data-testid="level-1-letter-pilot">
      <ConceptHint concepts={LEVEL_CONCEPTS[1] ?? []} soundEnabled={soundEnabled} compact />

      {!hideHeaderOverview && (
        <section className="hc-surface overflow-hidden rounded-3xl border-2 border-[#DFC99B] bg-[#FDFBF6]/95 p-5 sm:p-7 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-rose-700">
                <Sparkles className="h-3.5 w-3.5" />
                Пилот: 5 гласных
              </div>
              <h1 className="mt-1 font-display text-3xl font-black text-slate-900">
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
                          : 'border-[#E6D3AF] bg-[#FFFDF8] text-slate-400'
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
                        : 'border-[#EFE2C6] bg-[#FFFDF8] text-slate-400'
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
      )}

      <section className="hc-surface mx-auto max-w-5xl w-full rounded-3xl border-2 border-[#D4B47A] bg-gradient-to-b from-[#FFFDF9]/95 via-[#FDFBF6]/95 to-[#FBF5E6]/95 p-4 sm:p-8 lg:p-9 shadow-[0_18px_48px_rgba(88,63,28,0.16)] space-y-4 sm:space-y-6">
        {/* Compact vowel ribbon + task audio controls inside the card */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EFE2C6]">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1" aria-label="Гласные">
              {PILOT_LETTER_IDS.map((id, index) => {
                const item = pilotLetter(id);
                if (!item) return null;
                const isCurrent = index === safeLetterIndex;
                const isMastered = masteredLetters.includes(id);
                return (
                  <span
                    key={id}
                    className={`inline-flex h-8 min-w-8 items-center justify-center rounded-xl border-2 px-1.5 font-display text-sm font-black ${
                      isCurrent
                        ? 'border-rose-500 bg-rose-500 text-white shadow-2xs'
                        : isMastered
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-[#E6D3AF] bg-[#FFFDF8] text-slate-400'
                    }`}
                  >
                    {item.letter}
                  </span>
                );
              })}
            </div>
            <div className="hidden sm:block pl-1">
              <LessonProgressDots
                current={trial + 1}
                total={3}
                accent="rose"
                label={`Буква ${letter.letter}, шаг ${trial + 1} из 3`}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={playTaskAudio}
              className="btn-toy inline-flex min-h-11 items-center gap-1.5 rounded-2xl border-2 border-b-4 border-violet-200 bg-violet-50 px-3 sm:px-3.5 py-2 font-display text-xs sm:text-sm font-extrabold text-violet-900 hover:bg-violet-100 cursor-pointer"
            >
              <Volume2 className="h-4 w-4 sm:h-5 sm:w-5 text-violet-600" />
              Задание
            </button>
            <button
              type="button"
              onClick={speakSound}
              className="btn-toy inline-flex min-h-11 items-center gap-1.5 rounded-2xl border-2 border-b-4 border-sky-200 bg-sky-50 px-3 sm:px-3.5 py-2 font-display text-xs sm:text-sm font-extrabold text-sky-900 hover:bg-sky-100 cursor-pointer"
            >
              <Volume2 className="h-4 w-4 sm:h-5 sm:w-5 text-sky-600" />
              Звук
            </button>
          </div>
        </div>

        <div className="text-center sm:text-left">
          {!hideHeaderOverview && (
            <div className="text-xs font-extrabold uppercase tracking-wide text-rose-700">
              {PILOT_STAGE_TITLES[stage - 1]}
            </div>
          )}
          <h2 className="font-display text-xl font-black text-slate-900 sm:text-2xl">
            {stage === 1 && `Найди букву ${letter.letter}`}
            {stage === 2 && `Найди слово со звуком «${letter.soundCue}»`}
            {stage === 3 && `Найди все буквы ${letter.letter}`}
          </h2>
          {!hideHeaderOverview && (
            <p className="mt-1 text-sm text-slate-600">{STAGE_HINTS[stage - 1]}</p>
          )}
        </div>

        {stage === 1 && (
          <div className="grid gap-4 sm:gap-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div className="flex flex-row lg:flex-col items-center gap-3">
              <button
                type="button"
                onClick={speakSound}
                aria-label={`Послушать звук буквы ${letter.letter}`}
                className="btn-toy flex h-20 w-20 sm:h-28 sm:w-28 shrink-0 items-center justify-center rounded-3xl border-2 border-b-4 border-rose-300 bg-rose-50 font-display text-5xl sm:text-6xl font-black text-rose-600 hover:bg-rose-100 cursor-pointer shadow-xs"
              >
                {letter.letter}
              </button>
              <div className="flex-1 min-w-0 space-y-1.5">
                <LetterTraceCanvas
                  unit={letter}
                  soundEnabled={soundEnabled}
                  onTraced={() => {
                    if (!tracedCurrent) {
                      setTracedCurrent(true);
                      reportAttempt(true);
                    }
                  }}
                />
                {tracedCurrent && (
                  <div className="text-center text-xs font-extrabold text-emerald-700">
                    ✓ Буква обведена! Теперь выбери её справа.
                  </div>
                )}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {quizChoices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => handleQuizSelect(choice)}
                  className={`btn-toy flex aspect-square items-center justify-center rounded-3xl border-2 border-b-4 font-display text-4xl sm:text-5xl font-black transition-colors cursor-pointer ${
                    quizStatus === 'correct' && choice === letter.letter
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                      : quizStatus === 'retry' && choice === letter.letter
                        ? 'border-amber-400 bg-amber-50 text-amber-800'
                        : 'border-[#DFC99B] bg-[#FFFDF8] text-slate-900 hover:border-sky-400 hover:bg-sky-50'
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
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5">
            {dominoChoices.map(({ word, isCorrect }) => {
              const selected = dominoSelected === word.label;
              return (
                <div
                  key={word.label}
                  className={`relative rounded-3xl border-2 border-b-4 transition-all shadow-sm overflow-hidden ${
                    selected && isCorrect
                      ? 'border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-400/30 animate-card-pop'
                      : selected
                        ? 'border-amber-400 bg-amber-50/80 animate-gentle-wobble'
                        : 'border-[#DFC99B] bg-[#FFFDF8] hover:border-sky-400 hover:-translate-y-0.5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleDominoSelect(word.label, isCorrect)}
                    aria-label={`Выбрать картинку ${word.label}`}
                    className="w-full h-full p-2.5 sm:p-3 text-left cursor-pointer rounded-3xl focus-visible:outline-2 focus-visible:outline-sky-600"
                  >
                    {word.iconKey ? (
                      <StoryIllustration
                        illustrationKey={word.iconKey}
                        alt={word.label}
                        className="h-28 sm:h-44 lg:h-52 w-full rounded-2xl"
                      />
                    ) : (
                      <div className="flex h-28 sm:h-44 lg:h-52 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFF8EB] to-[#EAF7FF] text-5xl sm:text-6xl">
                        <span aria-hidden="true">{word.emoji}</span>
                      </div>
                    )}
                    {selected && isCorrect && (
                      <div className="mt-1.5 text-center font-display text-sm sm:text-base font-black text-emerald-800 animate-card-pop pr-10">
                        {word.label}
                      </div>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      cancelIntroAudio();
                      speakRussian(word.label.toLowerCase(), soundEnabled, 0.82, 'word');
                    }}
                    aria-label={`Послушать слово ${word.label}`}
                    className="btn-toy absolute bottom-2.5 right-2.5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-sky-300 bg-[#FDFBF6]/95 text-sky-700 shadow-sm hover:bg-sky-50 cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              );
            })}
            {dominoStatus === 'retry' && (
              <p className="col-span-2 sm:col-span-3 text-center text-sm font-bold text-amber-700">
                Послушай звук и выбери другую картинку!
              </p>
            )}
          </div>
        )}

        {stage === 3 && (
          <div>
            <div className="mx-auto grid max-w-sm sm:max-w-2xl grid-cols-3 gap-2.5 sm:gap-3.5">
              {detectiveTiles.map((tile) => {
                const found = foundTiles.includes(tile.id);
                const wrong = wrongTile === tile.id;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => handleDetectiveTile(tile.id, tile.isTarget)}
                    className={`btn-toy flex aspect-square items-center justify-center rounded-3xl border-2 border-b-4 font-display text-4xl sm:text-5xl font-black transition-colors cursor-pointer ${
                      found
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700 animate-card-pop'
                        : wrong
                          ? 'border-amber-400 bg-amber-50 text-amber-800 animate-gentle-wobble'
                          : 'border-[#DFC99B] bg-[#FFFDF8] text-slate-900 hover:border-sky-400 hover:bg-sky-50'
                    }`}
                  >
                    {tile.letter}
                  </button>
                );
              })}
            </div>
            <div
              className="mt-3 flex items-center justify-center gap-2"
              aria-label={`Найдено букв: ${foundTiles.length} из 2`}
            >
              {[0, 1].map((slot) => (
                <Star
                  key={slot}
                  className={`h-6 w-6 transition-transform ${
                    slot < foundTiles.length
                      ? 'fill-amber-400 text-amber-500 scale-110 animate-card-pop'
                      : 'fill-[#F5EBD6] text-[#D5BC8E]'
                  }`}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {overlay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4">
          <div className="animate-card-pop w-full max-w-md rounded-3xl border-2 border-[#DFC99B] bg-[#FDFBF6] p-6 text-center shadow-xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 border-2 border-emerald-300 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-black text-slate-900">{overlay.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{overlay.text}</p>
            {overlay.pilotDone && onOpenConsonants && (
              <button
                type="button"
                data-testid="pilot-overlay-consonants-btn"
                onClick={onOpenConsonants}
                className="btn-toy mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-4 py-3 font-display font-extrabold text-white border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer"
              >
                Перейти к букварю с Умкой
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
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
              className={`btn-toy ${overlay.pilotDone && onOpenConsonants ? 'mt-2.5' : 'mt-5'} inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 font-display font-extrabold text-white border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer`}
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
