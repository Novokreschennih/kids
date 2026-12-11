import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, CheckCircle2, ArrowRight, RotateCcw } from 'lucide-react';
import { IllustrationKey, SENTENCES } from '../../engine/curriculum';
import {
  CLOZE_SENTENCES,
  getScrambledSentenceWords,
  isSentenceWordOrderCorrect,
  LessonNumber,
  ScrambledWordToken,
} from '../../engine/lessons';
import { StoryIllustration } from '../StoryIllustration';
import { ConceptHint } from '../ConceptHint';
import { LEVEL_CONCEPTS } from '../../engine/concepts';
import { scrollPageToTop } from '../../utils/scroll';
import { playUiChime, speakRussian } from '../../utils/speech';
import { LessonProgressDots } from './LessonProgressDots';
import { LessonStepCompleteCard, LessonSubNav } from './LessonSubNav';

interface Level4SentencesProps {
  soundEnabled: boolean;
  autoPlayIntro: boolean;
  selectedLesson?: LessonNumber;
  completedLessons?: LessonNumber[];
  hideSubNav?: boolean;
  onSelectLesson?: (lesson: LessonNumber) => void;
  onLessonComplete?: (lesson: LessonNumber) => void;
  onBackToLessons?: () => void;
  onAttempt: (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    errorPattern?: 'meaning_skip';
  }) => void;
  onFinishMicroLesson: () => void;
}

export const Level4Sentences: React.FC<Level4SentencesProps> = ({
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
  const [activeLesson, setActiveLesson] = useState<LessonNumber>(selectedLesson ?? 1);
  const [internalCompletedLessons, setInternalCompletedLessons] = useState<LessonNumber[]>([]);
  const completedLessons = completedLessonsProp ?? internalCompletedLessons;
  const [lessonFinished, setLessonFinished] = useState(false);

  // Lesson 1 & 3 shared index over SENTENCES
  const [idx, setIdx] = useState(0);
  const [selectedKey, setSelectedKey] = useState<IllustrationKey | null>(null);
  const [result, setResult] = useState<'idle' | 'success' | 'retry'>('idle');
  const [highlightedWordIdx, setHighlightedWordIdx] = useState<number | null>(null);

  // Lesson 2 state (Cloze sentences)
  const [clozeIdx, setClozeIdx] = useState(0);
  const [clozePicked, setClozePicked] = useState<string | null>(null);
  const [clozeResult, setClozeResult] = useState<'idle' | 'success' | 'retry'>('idle');

  // Lesson 3 state (Scramble builder)
  const [builderIdx, setBuilderIdx] = useState(0);
  const [placedTokens, setPlacedTokens] = useState<ScrambledWordToken[]>([]);
  const [builderResult, setBuilderResult] = useState<'idle' | 'success' | 'retry'>('idle');

  const [startTime, setStartTime] = useState(() => Date.now());
  const karaokeTimersRef = useRef<number[]>([]);

  const sentence = SENTENCES[idx] ?? SENTENCES[0];
  const scenes = [
    { key: sentence.correctScene, caption: sentence.sceneCaption },
    ...sentence.distractorScenes,
  ].sort((a, b) => a.caption.localeCompare(b.caption, 'ru'));

  const clozeItem = CLOZE_SENTENCES[clozeIdx] ?? CLOZE_SENTENCES[0];
  const builderSentence = SENTENCES[builderIdx] ?? SENTENCES[0];
  const scrambledTokens = useMemo(
    () => getScrambledSentenceWords(builderSentence),
    [builderSentence]
  );

  const clearKaraokeTimers = () => {
    for (const timer of karaokeTimersRef.current) {
      window.clearTimeout(timer);
    }
    karaokeTimersRef.current = [];
  };

  useEffect(() => {
    return () => clearKaraokeTimers();
  }, []);

  useEffect(() => {
    clearKaraokeTimers();
    setHighlightedWordIdx(null);
  }, [sentence.id, activeLesson, lessonFinished]);

  useEffect(() => {
    if (selectedLesson && selectedLesson !== activeLesson) {
      clearKaraokeTimers();
      setActiveLesson(selectedLesson);
      setLessonFinished(false);
      setSelectedKey(null);
      setResult('idle');
      setClozePicked(null);
      setClozeResult('idle');
      setPlacedTokens([]);
      setBuilderResult('idle');
      setStartTime(Date.now());
    }
  }, [selectedLesson]);

  const switchLesson = (lesson: LessonNumber) => {
    clearKaraokeTimers();
    setActiveLesson(lesson);
    onSelectLesson?.(lesson);
    setLessonFinished(false);
    setSelectedKey(null);
    setResult('idle');
    setClozePicked(null);
    setClozeResult('idle');
    setPlacedTokens([]);
    setBuilderResult('idle');
    setStartTime(Date.now());
    scrollPageToTop();
  };

  const finishCurrentLesson = () => {
    setInternalCompletedLessons((prev) => (prev.includes(activeLesson) ? prev : [...prev, activeLesson]));
    onLessonComplete?.(activeLesson);
    setLessonFinished(true);
    playUiChime('celebrate');
    scrollPageToTop();
  };

  const handleListenSentence = () => {
    clearKaraokeTimers();
    speakRussian(sentence.text, soundEnabled, 0.85, 'sentence');
    sentence.words.forEach((_, wordIdx) => {
      const startTimer = window.setTimeout(() => {
        setHighlightedWordIdx(wordIdx);
      }, wordIdx * 540);
      karaokeTimersRef.current.push(startTimer);
    });
    const endTimer = window.setTimeout(() => {
      setHighlightedWordIdx(null);
    }, sentence.words.length * 540 + 480);
    karaokeTimersRef.current.push(endTimer);
  };

  const handleChoose = (key: IllustrationKey) => {
    setSelectedKey(key);
    const elapsed = Date.now() - startTime;
    const isCorrect = key === sentence.correctScene;

    if (isCorrect) {
      playUiChime('success');
      speakRussian(sentence.text, soundEnabled, 0.88, 'sentence');
      setResult('success');
      onAttempt({
        itemId: sentence.id,
        label: sentence.text,
        level: 4,
        isCorrect: true,
        responseMs: elapsed,
      });
    } else {
      playUiChime('gentle');
      speakRussian('Нажми на слова, чтобы проверить', soundEnabled, 0.9, 'sentence');
      setResult('retry');
      onAttempt({
        itemId: sentence.id,
        label: sentence.text,
        level: 4,
        isCorrect: false,
        responseMs: elapsed,
        errorPattern: 'meaning_skip',
      });
    }
  };

  const handleNext = () => {
    clearKaraokeTimers();
    setHighlightedWordIdx(null);
    if (idx < SENTENCES.length - 1) {
      setIdx((i) => i + 1);
      setSelectedKey(null);
      setResult('idle');
      setStartTime(Date.now());
      scrollPageToTop();
    } else {
      finishCurrentLesson();
    }
  };

  const handleClozeChoose = (word: string) => {
    setClozePicked(word);
    const elapsed = Date.now() - startTime;
    const isCorrect = word === clozeItem.missingWord;

    if (isCorrect) {
      playUiChime('success');
      speakRussian(clozeItem.fullText, soundEnabled, 0.88, 'sentence');
      setClozeResult('success');
      onAttempt({
        itemId: clozeItem.id,
        label: clozeItem.fullText,
        level: 4,
        isCorrect: true,
        responseMs: elapsed,
      });
    } else {
      playUiChime('gentle');
      speakRussian('Послушай ещё раз!', soundEnabled, 0.9, 'sentence');
      setClozeResult('retry');
      onAttempt({
        itemId: clozeItem.id,
        label: clozeItem.fullText,
        level: 4,
        isCorrect: false,
        responseMs: elapsed,
        errorPattern: 'meaning_skip',
      });
    }
  };

  const handleAddBuilderToken = (token: ScrambledWordToken) => {
    if (builderResult === 'success') return;
    if (placedTokens.some((t) => t.id === token.id)) return;
    speakRussian(token.word, soundEnabled, 0.82, 'word');
    const nextPlaced = [...placedTokens, token];
    setPlacedTokens(nextPlaced);

    if (nextPlaced.length === builderSentence.words.length) {
      const elapsed = Date.now() - startTime;
      const isCorrect = isSentenceWordOrderCorrect(builderSentence, nextPlaced);
      if (isCorrect) {
        playUiChime('success');
        speakRussian(builderSentence.text, soundEnabled, 0.88, 'sentence');
        setBuilderResult('success');
        onAttempt({
          itemId: builderSentence.id,
          label: builderSentence.text,
          level: 4,
          isCorrect: true,
          responseMs: elapsed,
        });
      } else {
        playUiChime('gentle');
        speakRussian('Нажми на слова, чтобы проверить', soundEnabled, 0.9, 'sentence');
        setBuilderResult('retry');
        onAttempt({
          itemId: builderSentence.id,
          label: builderSentence.text,
          level: 4,
          isCorrect: false,
          responseMs: elapsed,
          errorPattern: 'meaning_skip',
        });
      }
    } else {
      setBuilderResult('idle');
    }
  };

  const handleRemoveBuilderToken = (tokenId: string) => {
    if (builderResult === 'success') return;
    setPlacedTokens((prev) => prev.filter((t) => t.id !== tokenId));
    setBuilderResult('idle');
  };

  return (
    <div className="space-y-4 sm:space-y-6" data-testid="level-4-stage">
      {!hideSubNav && (
        <LessonSubNav
          levelId={4}
          activeLesson={activeLesson}
          completedLessons={completedLessons}
          accent="amber"
          soundEnabled={soundEnabled}
          autoPlayIntro={autoPlayIntro}
          onSelectLesson={switchLesson}
        />
      )}

      {!lessonFinished && (
        <ConceptHint concepts={LEVEL_CONCEPTS[4] ?? []} soundEnabled={soundEnabled} compact />
      )}

      {lessonFinished ? (
        <LessonStepCompleteCard
          levelId={4}
          lessonNumber={activeLesson}
          onNextLesson={activeLesson < 3 ? switchLesson : undefined}
          onBackToLessons={onBackToLessons}
          onFinishLevel={onFinishMicroLesson}
        />
      ) : activeLesson === 1 ? (
        <div className="hc-surface bg-gradient-to-b from-[#FFFDF9]/95 via-[#FDFBF6]/95 to-[#FBF5E6]/95 border-2 border-[#D4B47A] rounded-3xl p-4 sm:p-8 lg:p-9 max-w-5xl w-full mx-auto space-y-4 sm:space-y-6 shadow-[0_18px_48px_rgba(88,63,28,0.16)]">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EFE2C6]">
            <LessonProgressDots
              current={idx + 1}
              total={SENTENCES.length}
              accent="amber"
              label={`Предложение ${idx + 1} из ${SENTENCES.length}`}
            />
            <button
              type="button"
              onClick={handleListenSentence}
              aria-label="Послушать всё предложение"
              className="btn-toy inline-flex min-h-11 items-center gap-2 px-3.5 sm:px-4 py-2 rounded-2xl bg-amber-100 text-amber-950 border-2 border-b-4 border-amber-300 font-display text-xs sm:text-sm font-extrabold hover:bg-amber-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-5 h-5 text-amber-800" />
              Слушать
            </button>
          </div>

          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center gap-2">
              <h2 className="font-display text-lg sm:text-2xl font-black text-slate-900">
                Прочитай фразу и выбери картинку
              </h2>
              <button
                type="button"
                onClick={() => speakRussian('Прочитай фразу и выбери картинку.', soundEnabled, 0.88, 'sentence')}
                aria-label="Послушать задание"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 py-2">
              {sentence.words.map((word, i) => {
                const isHighlighted = highlightedWordIdx === i;
                return (
                  <button
                    key={`${word}-${i}`}
                    type="button"
                    onClick={() => {
                      clearKaraokeTimers();
                      setHighlightedWordIdx(i);
                      speakRussian(word, soundEnabled, 0.82, 'word');
                    }}
                    data-highlighted={isHighlighted ? 'true' : undefined}
                    className={`btn-toy min-h-11 px-4 py-2 rounded-2xl border-2 border-b-4 font-display text-2xl sm:text-3xl font-black cursor-pointer transition-all ${
                      isHighlighted
                        ? 'border-amber-400 bg-amber-100 text-amber-950 scale-105 ring-2 ring-amber-300/60'
                        : 'border-[#DFC99B] bg-[#FFFDF8] hover:bg-sky-50 hover:border-sky-400 text-slate-900'
                    }`}
                  >
                    {word}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5">
            {scenes.map((scene) => {
              const isSelected = selectedKey === scene.key;
              const isRight = scene.key === sentence.correctScene;
              return (
                <div
                  key={scene.key}
                  className={`relative rounded-3xl border-2 border-b-4 transition-all shadow-sm overflow-hidden ${
                    isSelected && isRight
                      ? 'border-emerald-500 ring-2 ring-emerald-400/30 bg-emerald-50/70 animate-card-pop'
                      : isSelected && !isRight
                        ? 'border-amber-400 bg-amber-50/70 animate-gentle-wobble'
                        : 'border-[#DFC99B] hover:border-sky-400 bg-[#FFFDF8] hover:-translate-y-0.5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleChoose(scene.key)}
                    aria-label={`Выбрать картинку: ${scene.caption}`}
                    className="w-full h-full p-2.5 sm:p-3 text-left cursor-pointer rounded-3xl focus-visible:outline-2 focus-visible:outline-sky-600"
                  >
                    <StoryIllustration illustrationKey={scene.key} alt={scene.caption} className="w-full h-24 sm:h-44 lg:h-52 rounded-2xl" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakRussian(scene.caption, soundEnabled, 0.85, 'sentence');
                    }}
                    aria-label={`Послушать картинку: ${scene.caption}`}
                    className="btn-toy absolute bottom-2.5 right-2.5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-sky-300 bg-[#FDFBF6]/95 text-sky-700 shadow-sm hover:bg-sky-50 cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              );
            })}
          </div>

          {result === 'success' && (
            <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-emerald-950 font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                Точно! Картинка полностью подходит к предложению.
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
              >
                {idx < SENTENCES.length - 1 ? 'Дальше' : 'Завершить урок 1'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {result === 'retry' && (
            <div className="animate-gentle-wobble rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 text-sm text-amber-950 font-medium">
              Нажми на слова выше, чтобы проверить каждое слово, и посмотри на картинки ещё раз.
            </div>
          )}
        </div>
      ) : activeLesson === 2 ? (
        /* Lesson 2: Дополни предложение по смыслу */
        <div className="hc-surface bg-gradient-to-b from-[#FFFDF9]/95 via-[#FDFBF6]/95 to-[#FBF5E6]/95 border-2 border-[#D4B47A] rounded-3xl p-4 sm:p-8 lg:p-9 max-w-5xl w-full mx-auto space-y-4 sm:space-y-6 shadow-[0_18px_48px_rgba(88,63,28,0.16)]">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EFE2C6]">
            <LessonProgressDots
              current={clozeIdx + 1}
              total={CLOZE_SENTENCES.length}
              accent="amber"
              label={`Фраза ${clozeIdx + 1} из ${CLOZE_SENTENCES.length}`}
            />
            <button
              type="button"
              onClick={() => speakRussian(clozeItem.fullText, soundEnabled, 0.85, 'sentence')}
              className="btn-toy inline-flex min-h-11 items-center gap-2 px-3.5 sm:px-4 py-2 rounded-2xl bg-amber-100 text-amber-950 border-2 border-b-4 border-amber-300 font-display text-xs sm:text-sm font-extrabold hover:bg-amber-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-amber-800" />
              Слушать
            </button>
          </div>

          <div className="max-w-xs mx-auto">
            <div className="w-full rounded-3xl border-2 border-[#DFC99B] bg-[#FFFDF8] p-2 shadow-xs">
              <StoryIllustration
                illustrationKey={clozeItem.illustrationKey}
                alt={clozeItem.fullText}
                className="w-full h-28 sm:h-40 lg:h-48 rounded-2xl"
              />
            </div>
          </div>

          <div className="text-center font-display text-xl sm:text-3xl font-black text-slate-900 leading-relaxed">
            <span>{clozeItem.before} </span>
            <span
              data-testid="cloze-slot"
              className={`inline-flex min-w-[96px] sm:min-w-[110px] items-center justify-center px-3 py-1 rounded-2xl border-2 border-dashed mx-1 ${
                clozeResult === 'success'
                  ? 'border-emerald-500 bg-emerald-100 text-emerald-900 animate-card-pop'
                  : 'border-[#D8BC91] bg-[#FFF8EB] text-amber-800'
              }`}
            >
              {clozeResult === 'success' ? clozeItem.missingWord : '___'}
            </span>
            <span>{clozeItem.after}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4 max-w-2xl mx-auto">
            {clozeItem.options.map((opt) => {
              const isPicked = clozePicked === opt;
              const isRight = opt === clozeItem.missingWord;
              return (
                <div key={opt} className="flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => handleClozeChoose(opt)}
                    className={`btn-toy flex-1 min-h-11 py-3 px-4 rounded-2xl border-2 border-b-4 font-display text-xl font-black cursor-pointer ${
                      isPicked && isRight
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-900 animate-card-pop'
                        : isPicked && !isRight
                          ? 'bg-amber-50 border-amber-400 text-amber-900 animate-gentle-wobble'
                          : 'bg-[#FFFDF8] border-[#DFC99B] text-slate-900 hover:border-sky-400 hover:bg-sky-50'
                    }`}
                  >
                    {opt}
                  </button>
                  <button
                    type="button"
                    onClick={() => speakRussian(opt, soundEnabled, 0.82, 'word')}
                    aria-label={`Послушать слово ${opt}`}
                    className="btn-toy inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-sky-200 bg-[#FFFDF8] text-sky-700 hover:bg-sky-50 cursor-pointer shrink-0 self-center"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              );
            })}
          </div>

          {clozeResult === 'success' && (
            <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-emerald-950 font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                Отлично! Получилось: «{clozeItem.fullText}»
              </div>
              <button
                type="button"
                onClick={() => {
                  if (clozeIdx < CLOZE_SENTENCES.length - 1) {
                    setClozeIdx((i) => i + 1);
                    setClozePicked(null);
                    setClozeResult('idle');
                    setStartTime(Date.now());
                  } else {
                    finishCurrentLesson();
                  }
                }}
                className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
              >
                {clozeIdx < CLOZE_SENTENCES.length - 1 ? 'Дальше' : 'Завершить урок 2'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {clozeResult === 'retry' && (
            <div className="animate-gentle-wobble rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 text-sm text-amber-950 font-medium">
              Посмотри на картинку и попробуй другое слово!
            </div>
          )}
        </div>
      ) : (
        /* Lesson 3: Собери фразу из слов */
        <div className="hc-surface bg-gradient-to-b from-[#FFFDF9]/95 via-[#FDFBF6]/95 to-[#FBF5E6]/95 border-2 border-[#D4B47A] rounded-3xl p-4 sm:p-8 lg:p-9 max-w-5xl w-full mx-auto space-y-4 sm:space-y-6 shadow-[0_18px_48px_rgba(88,63,28,0.16)]">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EFE2C6]">
            <LessonProgressDots
              current={builderIdx + 1}
              total={SENTENCES.length}
              accent="amber"
              label={`Фраза ${builderIdx + 1} из ${SENTENCES.length}`}
            />
            <button
              type="button"
              onClick={() => speakRussian(builderSentence.text, soundEnabled, 0.85, 'sentence')}
              className="btn-toy inline-flex min-h-11 items-center gap-2 px-3.5 sm:px-4 py-2 rounded-2xl bg-amber-100 text-amber-950 border-2 border-b-4 border-amber-300 font-display text-xs sm:text-sm font-extrabold hover:bg-amber-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-amber-800" />
              Слушать
            </button>
          </div>

          <div className="max-w-xs mx-auto text-center space-y-2">
            <div className="w-full rounded-3xl border-2 border-[#DFC99B] bg-[#FFFDF8] p-2 shadow-xs">
              <StoryIllustration
                illustrationKey={builderSentence.correctScene}
                alt={builderSentence.sceneCaption}
                className="w-full h-28 sm:h-40 lg:h-44 rounded-2xl"
              />
            </div>
            <div className="inline-flex items-center justify-center gap-2">
              <h2 className="font-display text-lg sm:text-xl font-black text-slate-900">
                Собери фразу по порядку
              </h2>
              <button
                type="button"
                onClick={() => speakRussian('Собери фразу по порядку.', soundEnabled, 0.88, 'sentence')}
                aria-label="Послушать задание"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <div
              data-testid="sentence-builder-slots"
              className={`min-h-[68px] min-w-[240px] flex-1 max-w-2xl px-4 py-3 rounded-2xl border-2 border-dashed flex flex-wrap items-center justify-center gap-2 ${
                builderResult === 'success'
                  ? 'border-emerald-500 bg-emerald-50/70'
                  : builderResult === 'retry'
                    ? 'border-amber-400 bg-amber-50/60'
                    : 'border-[#D8BC91] bg-[#FFF8EB]'
              }`}
            >
              {placedTokens.length === 0 ? (
                <span className="text-sm font-bold text-[#9B855B]">Выбирай слова ниже…</span>
              ) : (
                placedTokens.map((tok) => (
                  <button
                    key={tok.id}
                    type="button"
                    onClick={() => handleRemoveBuilderToken(tok.id)}
                    className="btn-toy min-h-11 px-4 py-2 rounded-xl bg-[#FFFDF8] border-2 border-b-4 border-sky-300 font-display text-xl font-black text-slate-900 hover:bg-rose-50 cursor-pointer"
                  >
                    {tok.word}
                  </button>
                ))
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setPlacedTokens([]);
                setBuilderResult('idle');
              }}
              aria-label="Сбросить слова"
              className="btn-toy inline-flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-b-4 border-[#DEC79F] bg-[#FFFDF8] text-slate-600 hover:bg-[#FFF8EB] cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            {scrambledTokens.map((tok) => {
              const isUsed = placedTokens.some((p) => p.id === tok.id);
              return (
                <button
                  key={tok.id}
                  type="button"
                  disabled={isUsed}
                  onClick={() => handleAddBuilderToken(tok)}
                  className={`btn-toy min-h-11 px-5 py-3 rounded-2xl border-2 border-b-4 font-display text-xl sm:text-2xl font-black transition-all ${
                    isUsed
                      ? 'bg-[#EFE2C6]/60 border-[#DEC79F] text-[#A9936B] cursor-default'
                      : 'bg-[#FFFDF8] border-[#DFC99B] text-slate-900 hover:border-sky-400 hover:bg-sky-50 cursor-pointer'
                  }`}
                >
                  {tok.word}
                </button>
              );
            })}
          </div>

          {builderResult === 'success' && (
            <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-emerald-950 font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                Здорово! «{builderSentence.text}»
              </div>
              <button
                type="button"
                onClick={() => {
                  if (builderIdx < SENTENCES.length - 1) {
                    setBuilderIdx((i) => i + 1);
                    setPlacedTokens([]);
                    setBuilderResult('idle');
                    setStartTime(Date.now());
                  } else {
                    finishCurrentLesson();
                  }
                }}
                className="btn-toy inline-flex min-h-11 items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
              >
                {builderIdx < SENTENCES.length - 1 ? 'Дальше' : 'Завершить урок 3'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {builderResult === 'retry' && (
            <div className="animate-gentle-wobble rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 text-sm text-amber-950 font-medium">
              Порядок чуть перепутался — нажми на слово сверху, чтобы убрать, или сбрось и послушай фразу.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
