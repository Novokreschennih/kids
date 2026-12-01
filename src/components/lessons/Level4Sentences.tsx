import React, { useEffect, useRef, useState } from 'react';
import { Volume2, CheckCircle2, ArrowRight } from 'lucide-react';
import { IllustrationKey, SENTENCES } from '../../engine/curriculum';
import { StoryIllustration } from '../StoryIllustration';
import { scrollPageToTop } from '../../utils/scroll';
import { playSoftChime, speakRussian } from '../../utils/speech';

interface Level4SentencesProps {
  soundEnabled: boolean;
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
  onAttempt,
  onFinishMicroLesson,
}) => {
  const [idx, setIdx] = useState(0);
  const [selectedKey, setSelectedKey] = useState<IllustrationKey | null>(null);
  const [result, setResult] = useState<'idle' | 'success' | 'retry'>('idle');
  const [highlightedWordIdx, setHighlightedWordIdx] = useState<number | null>(null);
  const [startTime, setStartTime] = useState(() => Date.now());
  const karaokeTimersRef = useRef<number[]>([]);

  const sentence = SENTENCES[idx] ?? SENTENCES[0];
  const scenes = [
    { key: sentence.correctScene, caption: sentence.sceneCaption },
    ...sentence.distractorScenes,
  ].sort((a, b) => a.caption.localeCompare(b.caption, 'ru'));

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
  }, [sentence.id]);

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
    } else {
      onFinishMicroLesson();
    }
    scrollPageToTop();
  };

  return (
    <div className="space-y-6" data-testid="level-4-stage">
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
              {idx < SENTENCES.length - 1 ? 'Следующее предложение' : 'Завершить мини-урок'}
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
  );
};
