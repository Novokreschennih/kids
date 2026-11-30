import React, { useState } from 'react';
import { Volume2, CheckCircle2, ArrowRight } from 'lucide-react';
import { IllustrationKey, SENTENCES } from '../../engine/curriculum';
import { StoryIllustration } from '../StoryIllustration';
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
  const [startTime, setStartTime] = useState(() => Date.now());

  const sentence = SENTENCES[idx] ?? SENTENCES[0];
  const scenes = [
    { key: sentence.correctScene, caption: sentence.sceneCaption },
    ...sentence.distractorScenes,
  ].sort((a, b) => a.caption.localeCompare(b.caption, 'ru'));

  const handleChoose = (key: IllustrationKey) => {
    setSelectedKey(key);
    const elapsed = Date.now() - startTime;
    const isCorrect = key === sentence.correctScene;

    if (isCorrect) {
      playSoftChime('success', soundEnabled);
      speakRussian(sentence.text, soundEnabled, 0.88);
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
    if (idx < SENTENCES.length - 1) {
      setIdx((i) => i + 1);
      setSelectedKey(null);
      setResult('idle');
      setStartTime(Date.now());
    } else {
      onFinishMicroLesson();
    }
  };

  return (
    <div className="space-y-6" data-testid="level-4-stage">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="text-sm text-slate-500 font-mono-num">
          Предложение {idx + 1} из {SENTENCES.length} · Уровень 4: Понимание фразы
        </div>
        <button
          type="button"
          onClick={() => speakRussian(sentence.text, soundEnabled, 0.85)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 text-slate-800 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
        >
          <Volume2 className="w-5 h-5 text-sky-600" />
          Послушать всё предложение
        </button>
      </div>

      <div className="hc-surface bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-3">
          <div className="text-xs text-slate-500">
            Прочитай предложение (нажми на любое слово для подсказки) и выбери подходящую картинку
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 py-3">
            {sentence.words.map((word, i) => (
              <button
                key={`${word}-${i}`}
                type="button"
                onClick={() => {
                  speakRussian(word, soundEnabled, 0.82);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 text-2xl sm:text-3xl font-bold text-slate-900 transition-colors cursor-pointer"
              >
                {word}
              </button>
            ))}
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
                className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                  isSelected && isRight
                    ? 'border-emerald-600 ring-2 ring-emerald-500/20 bg-emerald-50/40'
                    : isSelected && !isRight
                      ? 'border-amber-500 bg-amber-50/40'
                      : 'border-slate-200 hover:border-sky-400 bg-white'
                }`}
              >
                <StoryIllustration illustrationKey={scene.key} alt={scene.caption} className="w-full h-36 mb-2.5" />
                <div className="text-sm font-medium text-slate-700">{scene.caption}</div>
              </button>
            );
          })}
        </div>

        {result === 'success' && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-emerald-950 font-semibold">
              <CheckCircle2 className="w-5 h-5 text-emerald-700" />
              Точно! Картинка полностью подходит к предложению.
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 text-white font-semibold hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              {idx < SENTENCES.length - 1 ? 'Следующее предложение' : 'Завершить мини-урок'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {result === 'retry' && (
          <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 text-sm text-amber-950 font-medium">
            Нажми на слова выше, чтобы проверить каждое слово, и посмотри на картинки ещё раз.
          </div>
        )}
      </div>
    </div>
  );
};
