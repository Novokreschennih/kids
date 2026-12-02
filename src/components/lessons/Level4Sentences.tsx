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
import { scrollPageToTop } from '../../utils/scroll';
import { playSoftChime, speakRussian } from '../../utils/speech';
import { LessonStepCompleteCard, LessonSubNav } from './LessonSubNav';

interface Level4SentencesProps {
  soundEnabled: boolean;
  autoPlayIntro: boolean;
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
  onAttempt,
  onFinishMicroLesson,
}) => {
  const [activeLesson, setActiveLesson] = useState<LessonNumber>(1);
  const [completedLessons, setCompletedLessons] = useState<LessonNumber[]>([]);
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

  const switchLesson = (lesson: LessonNumber) => {
    clearKaraokeTimers();
    setActiveLesson(lesson);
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
    setCompletedLessons((prev) => (prev.includes(activeLesson) ? prev : [...prev, activeLesson]));
    setLessonFinished(true);
    playSoftChime('celebrate', soundEnabled);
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
      playSoftChime('success', soundEnabled);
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
      playSoftChime('gentle', soundEnabled);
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
      playSoftChime('success', soundEnabled);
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
      playSoftChime('gentle', soundEnabled);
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
        playSoftChime('success', soundEnabled);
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
        playSoftChime('gentle', soundEnabled);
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
    <div className="space-y-6" data-testid="level-4-stage">
      <LessonSubNav
        levelId={4}
        activeLesson={activeLesson}
        completedLessons={completedLessons}
        accent="amber"
        soundEnabled={soundEnabled}
        autoPlayIntro={autoPlayIntro}
        onSelectLesson={switchLesson}
      />

      {lessonFinished ? (
        <LessonStepCompleteCard
          levelId={4}
          lessonNumber={activeLesson}
          onNextLesson={activeLesson < 3 ? switchLesson : undefined}
          onFinishLevel={onFinishMicroLesson}
        />
      ) : activeLesson === 1 ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-sky-200/80 pb-4">
            <div className="text-sm text-slate-600 font-mono-num font-semibold">
              Предложение {idx + 1} из {SENTENCES.length}
            </div>
            <button
              type="button"
              onClick={handleListenSentence}
              aria-label="Послушать всё предложение"
              className="btn-toy inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-100 text-amber-950 border-2 border-b-4 border-amber-300 font-display font-extrabold hover:bg-amber-200 cursor-pointer"
            >
              <Volume2 className="w-5 h-5 text-amber-800" />
              Слушать
            </button>
          </div>

          <div className="hc-surface bg-white/95 border-2 border-amber-200 rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6 shadow-sm">
            <div className="text-center space-y-3">
              <div className="text-xs font-semibold text-slate-600">
                Прочитай предложение (нажми на любое слово для подсказки) и выбери подходящую картинку
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 py-3">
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
                      className={`btn-toy px-4 py-2.5 rounded-2xl border-2 border-b-4 font-display text-2xl sm:text-3xl font-black cursor-pointer transition-all ${
                        isHighlighted
                          ? 'border-amber-400 bg-amber-100 text-amber-950 scale-105 ring-2 ring-amber-300/60'
                          : 'border-sky-200 bg-sky-50 hover:bg-sky-100 hover:border-sky-400 text-slate-900'
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {scenes.map((scene) => {
                const isSelected = selectedKey === scene.key;
                const isRight = scene.key === sentence.correctScene;
                return (
                  <button
                    key={scene.key}
                    type="button"
                    onClick={() => handleChoose(scene.key)}
                    aria-label={`Выбрать картинку: ${scene.caption}`}
                    className={`rounded-3xl border-2 border-b-4 p-3 text-left transition-all cursor-pointer ${
                      isSelected && isRight
                        ? 'border-emerald-500 ring-2 ring-emerald-400/30 bg-emerald-50/60 animate-card-pop'
                        : isSelected && !isRight
                          ? 'border-amber-400 bg-amber-50/60 animate-gentle-wobble'
                          : 'border-sky-200 hover:border-sky-400 bg-white hover:-translate-y-0.5'
                    }`}
                  >
                    <StoryIllustration illustrationKey={scene.key} alt={scene.caption} className="w-full h-44 rounded-2xl" />
                  </button>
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
                  className="btn-toy inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
                >
                  {idx < SENTENCES.length - 1 ? 'Следующее предложение' : 'Завершить урок 1'}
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
        </div>
      ) : activeLesson === 2 ? (
        /* Lesson 2: Дополни предложение по смыслу */
        <div className="hc-surface bg-white/95 border-2 border-amber-200 rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-100 pb-4">
            <span className="font-mono-num text-sm font-bold text-slate-600">
              Фраза {clozeIdx + 1} / {CLOZE_SENTENCES.length}
            </span>
            <button
              type="button"
              onClick={() => speakRussian(clozeItem.fullText, soundEnabled, 0.85, 'sentence')}
              className="btn-toy inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-100 text-amber-950 border-2 border-b-4 border-amber-300 font-display font-extrabold hover:bg-amber-200 cursor-pointer"
            >
              <Volume2 className="w-5 h-5 text-amber-800" />
              Послушать подсказку
            </button>
          </div>

          <div className="max-w-xs mx-auto">
            <StoryIllustration
              illustrationKey={clozeItem.illustrationKey}
              alt={clozeItem.fullText}
              className="w-full h-40 rounded-2xl"
            />
          </div>

          <div className="text-center font-display text-2xl sm:text-3xl font-black text-slate-900 leading-relaxed">
            <span>{clozeItem.before} </span>
            <span
              data-testid="cloze-slot"
              className={`inline-flex min-w-[110px] items-center justify-center px-3 py-1 rounded-2xl border-2 border-dashed mx-1 ${
                clozeResult === 'success'
                  ? 'border-emerald-500 bg-emerald-100 text-emerald-900 animate-card-pop'
                  : 'border-amber-400 bg-amber-50 text-amber-800'
              }`}
            >
              {clozeResult === 'success' ? clozeItem.missingWord : '___'}
            </span>
            <span>{clozeItem.after}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
            {clozeItem.options.map((opt) => {
              const isPicked = clozePicked === opt;
              const isRight = opt === clozeItem.missingWord;
              return (
                <div key={opt} className="flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => handleClozeChoose(opt)}
                    className={`btn-toy flex-1 py-3.5 px-4 rounded-2xl border-2 border-b-4 font-display text-xl font-black cursor-pointer ${
                      isPicked && isRight
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-900 animate-card-pop'
                        : isPicked && !isRight
                          ? 'bg-amber-50 border-amber-400 text-amber-900 animate-gentle-wobble'
                          : 'bg-sky-50/70 border-sky-200 text-slate-900 hover:border-sky-400 hover:bg-sky-100/70'
                    }`}
                  >
                    {opt}
                  </button>
                  <button
                    type="button"
                    onClick={() => speakRussian(opt, soundEnabled, 0.82, 'word')}
                    aria-label={`Послушать слово ${opt}`}
                    className="btn-toy px-3 rounded-2xl border-2 border-b-4 border-sky-200 bg-white text-sky-700 hover:bg-sky-50 cursor-pointer shrink-0"
                  >
                    <Volume2 className="w-4 h-4" />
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
                className="btn-toy inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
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
        <div className="hc-surface bg-white/95 border-2 border-amber-200 rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-100 pb-4">
            <span className="font-mono-num text-sm font-bold text-slate-600">
              Фраза {builderIdx + 1} / {SENTENCES.length}
            </span>
            <button
              type="button"
              onClick={() => speakRussian(builderSentence.text, soundEnabled, 0.85, 'sentence')}
              className="btn-toy inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-100 text-amber-950 border-2 border-b-4 border-amber-300 font-display font-extrabold hover:bg-amber-200 cursor-pointer"
            >
              <Volume2 className="w-5 h-5 text-amber-800" />
              Послушать фразу
            </button>
          </div>

          <div className="max-w-xs mx-auto text-center space-y-2">
            <StoryIllustration
              illustrationKey={builderSentence.correctScene}
              alt={builderSentence.sceneCaption}
              className="w-full h-36 rounded-2xl"
            />
            <p className="text-xs sm:text-sm font-semibold text-slate-500">
              Нажимай на слова по порядку, чтобы собрать предложение
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <div
              data-testid="sentence-builder-slots"
              className={`min-h-[72px] min-w-[260px] flex-1 max-w-2xl px-4 py-3 rounded-2xl border-2 border-dashed flex flex-wrap items-center justify-center gap-2 ${
                builderResult === 'success'
                  ? 'border-emerald-500 bg-emerald-50/70'
                  : builderResult === 'retry'
                    ? 'border-amber-400 bg-amber-50/60'
                    : 'border-amber-300 bg-amber-50/30'
              }`}
            >
              {placedTokens.length === 0 ? (
                <span className="text-sm font-bold text-slate-400">Выбирай слова ниже…</span>
              ) : (
                placedTokens.map((tok) => (
                  <button
                    key={tok.id}
                    type="button"
                    onClick={() => handleRemoveBuilderToken(tok.id)}
                    className="btn-toy px-4 py-2 rounded-xl bg-white border-2 border-b-4 border-sky-300 font-display text-xl font-black text-slate-900 hover:bg-rose-50 cursor-pointer"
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
              className="btn-toy p-3 rounded-2xl border-2 border-b-4 border-slate-300 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {scrambledTokens.map((tok) => {
              const isUsed = placedTokens.some((p) => p.id === tok.id);
              return (
                <button
                  key={tok.id}
                  type="button"
                  disabled={isUsed}
                  onClick={() => handleAddBuilderToken(tok)}
                  className={`btn-toy px-5 py-3 rounded-2xl border-2 border-b-4 font-display text-xl sm:text-2xl font-black transition-all ${
                    isUsed
                      ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-default'
                      : 'bg-sky-50 border-sky-300 text-slate-900 hover:border-sky-500 hover:bg-sky-100 cursor-pointer'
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
                className="btn-toy inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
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
