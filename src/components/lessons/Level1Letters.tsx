import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, RotateCcw, CheckCircle2, ArrowRight, ArrowLeft, Pencil, ChevronDown } from 'lucide-react';
import { IllustrationKey, PHONEMES, PhonemeUnit } from '../../engine/curriculum';
import {
  ErrorPatternId,
  evaluateStrokeTraceCoverage,
  getRecommendedPhonemeIndex,
  LearnerState,
} from '../../engine/mastery';
import { StoryIllustration } from '../StoryIllustration';
import { scrollPageToTop } from '../../utils/scroll';
import { playSoftChime, speakRussian } from '../../utils/speech';

const SAMPLE_WORD_ILLUSTRATIONS: Record<string, IllustrationKey> = {
  мыло: 'soap',
  луна: 'moon',
  лимон: 'lemon',
  мама: 'mom',
  рама: 'frame',
  молоко: 'milk',
  дом: 'house',
  кот: 'cat',
  рыба: 'fish',
  лиса: 'fox',
  зонт: 'umbrella',
  солнце: 'sun',
  мяч: 'ball',
};

interface Level1LettersProps {
  state: LearnerState;
  soundEnabled: boolean;
  onAttempt: (params: {
    itemId: string;
    label: string;
    level: number;
    isCorrect: boolean;
    responseMs: number;
    errorPattern?: ErrorPatternId;
  }) => void;
  onFinishMicroLesson: () => void;
}

export const Level1Letters: React.FC<Level1LettersProps> = ({
  state,
  soundEnabled,
  onAttempt,
  onFinishMicroLesson,
}) => {
  const initialPhonemeIdx = useMemo(() => getRecommendedPhonemeIndex(state), []);

  const [phonemeIdx, setPhonemeIdx] = useState(initialPhonemeIdx);
  const [hasTraced, setHasTraced] = useState(false);
  const [quizResult, setQuizResult] = useState<'idle' | 'correct' | 'retry'>('idle');
  const [showAllLetters, setShowAllLetters] = useState(false);
  const [startTime, setStartTime] = useState(() => Date.now());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const alphabetRef = useRef<HTMLDivElement | null>(null);
  const isDrawingRef = useRef(false);
  const paintedPointsRef = useRef<Array<[number, number]>>([]);

  const unit: PhonemeUnit = PHONEMES[phonemeIdx] ?? PHONEMES[0];
  const isVowel = unit.category === 'vowel';
  const isSpecial = unit.category === 'special';
  const isIotatedVowel = ['Е', 'Ё', 'Ю', 'Я'].includes(unit.letter);
  const hasSingleSound = !isSpecial && !isIotatedVowel;

  // Build 3 deterministic quiz choices prioritizing visually similar mirrorPairs when available
  const quizChoices = useMemo(() => {
    const mirrorDistractors = (unit.mirrorPairs ?? [])
      .map((letter) => PHONEMES.find((p) => p.letter === letter))
      .filter((p): p is PhonemeUnit => Boolean(p && p.id !== unit.id));
    const fallbackDistractors = PHONEMES.filter(
      (p) => p.id !== unit.id && !mirrorDistractors.some((m) => m.id === p.id),
    );
    const distractors = [...mirrorDistractors, ...fallbackDistractors].slice(0, 2);
    return [unit, ...distractors].sort((a, b) => a.letter.localeCompare(b.letter, 'ru'));
  }, [unit]);

  const drawGuide = (canvas: HTMLCanvasElement, ph: PhonemeUnit) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle ruled paper lines
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.lineTo(200, 34);
    ctx.moveTo(0, 168);
    ctx.lineTo(200, 168);
    ctx.stroke();

    // Soft translucent base guide
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of ph.strokes) {
      if (stroke.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0][0], stroke[0][1]);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i][0], stroke[i][1]);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Crisp dashed centerline + starting point dot
    ctx.save();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([6, 10]);

    for (const stroke of ph.strokes) {
      if (stroke.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0][0], stroke[0][1]);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i][0], stroke[i][1]);
      }
      ctx.stroke();
    }
    ctx.restore();

    if (ph.strokes[0]?.[0]) {
      const [x0, y0] = ph.strokes[0][0];
      const pt1 = ph.strokes[0][1];
      const accent = ph.category === 'vowel' ? '#DC2626' : '#0284C7';
      if (pt1) {
        const dx = pt1[0] - x0;
        const dy = pt1[1] - y0;
        const len = Math.hypot(dx, dy);
        if (len > 12) {
          const ux = dx / len;
          const uy = dy / len;
          const ax = x0 + ux * 24;
          const ay = y0 + uy * 24;
          ctx.save();
          ctx.strokeStyle = accent;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(ax, ay);
          ctx.moveTo(ax - ux * 7 - uy * 5, ay - uy * 7 + ux * 5);
          ctx.lineTo(ax, ay);
          ctx.lineTo(ax - ux * 7 + uy * 5, ay - uy * 7 - ux * 5);
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.save();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(x0, y0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  useEffect(() => {
    if (canvasRef.current) {
      drawGuide(canvasRef.current, unit);
    }
    paintedPointsRef.current = [];
    setHasTraced(false);
    setQuizResult('idle');
    setStartTime(Date.now());

    const container = alphabetRef.current;
    const selected = container?.querySelector<HTMLElement>(`[data-phoneme-id="${unit.id}"]`);
    if (container && selected) {
      container.scrollTo({
        left: selected.offsetLeft - container.clientWidth / 2 + selected.clientWidth / 2,
        behavior: 'auto',
      });
    }
  }, [phonemeIdx, unit, showAllLetters]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      speakRussian(unit.soundCue, soundEnabled, 0.72, 'phoneme');
    }, 300);
    return () => window.clearTimeout(timer);
  }, [unit.id, unit.soundCue, soundEnabled]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    isDrawingRef.current = true;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPointerPos(e);
    paintedPointsRef.current.push([x, y]);

    ctx.strokeStyle = isVowel ? '#DC2626' : '#0284C7';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerPos(e);
    paintedPointsRef.current.push([x, y]);
    ctx.lineTo(x, y);
    ctx.stroke();
    if (!hasTraced && evaluateStrokeTraceCoverage(unit.strokes, paintedPointsRef.current)) {
      setHasTraced(true);
      playSoftChime('success', soundEnabled);
      speakRussian('Отлично обведено!', soundEnabled, 0.9, 'sentence');
    }
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleClearCanvas = () => {
    if (canvasRef.current) {
      drawGuide(canvasRef.current, unit);
    }
    paintedPointsRef.current = [];
    setHasTraced(false);
  };

  const handleSpeakSound = () => {
    speakRussian(unit.soundCue, soundEnabled, 0.72, 'phoneme');
  };

  const handleSpeakQuizPrompt = () => {
    const prompt = hasSingleSound ? `Найди звук ${unit.soundCue}` : `Найди букву ${unit.letter}`;
    speakRussian(prompt, soundEnabled, 0.85, 'sentence');
  };

  const handleQuizSelect = (chosen: PhonemeUnit) => {
    const elapsed = Date.now() - startTime;
    if (chosen.id === unit.id) {
      playSoftChime('success', soundEnabled);
      speakRussian(chosen.soundCue, soundEnabled, 0.78, 'phoneme');
      setQuizResult('correct');
      onAttempt({
        itemId: unit.id,
        label: unit.letter,
        level: 1,
        isCorrect: true,
        responseMs: elapsed,
      });
    } else {
      playSoftChime('gentle', soundEnabled);
      speakRussian('Послушай ещё раз!', soundEnabled, 0.9, 'sentence');
      setQuizResult('retry');
      const isMirror = Boolean(unit.mirrorPairs?.includes(chosen.letter));
      onAttempt({
        itemId: unit.id,
        label: unit.letter,
        level: 1,
        isCorrect: false,
        responseMs: elapsed,
        errorPattern: isMirror ? 'mirror_confusion' : undefined,
      });
    }
  };

  return (
    <div className="space-y-6" data-testid="level-1-stage">
      {/* Focused Step Bar + Collapsible Full Alphabet */}
      <div className="space-y-3 border-b-2 border-sky-200/80 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPhonemeIdx((i) => Math.max(0, i - 1))}
              disabled={phonemeIdx === 0}
              aria-label="Предыдущий звук"
              className="btn-toy p-2.5 rounded-xl bg-white border border-b-2 border-slate-300 text-slate-700 hover:border-sky-400 disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="font-mono-num text-sm font-extrabold text-slate-700 px-2">
              {phonemeIdx + 1} / {PHONEMES.length}
            </span>
            <button
              type="button"
              onClick={() => setPhonemeIdx((i) => Math.min(PHONEMES.length - 1, i + 1))}
              disabled={phonemeIdx === PHONEMES.length - 1}
              aria-label="Следующий звук"
              className="btn-toy p-2.5 rounded-xl bg-white border border-b-2 border-slate-300 text-slate-700 hover:border-sky-400 disabled:opacity-40 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAllLetters((v) => !v)}
            aria-expanded={showAllLetters}
            className="btn-toy inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 border border-b-2 border-sky-200 text-xs font-extrabold text-sky-900 hover:bg-sky-100 cursor-pointer"
          >
            Все буквы ({PHONEMES.length})
            <ChevronDown className={`w-4 h-4 transition-transform ${showAllLetters ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {showAllLetters && (
          <div ref={alphabetRef} className="flex flex-nowrap items-center gap-2 overflow-x-auto pt-1 pb-1" aria-label="Алфавит">
            {PHONEMES.map((ph, idx) => {
              const active = idx === phonemeIdx;
              const phVowel = ph.category === 'vowel';
              return (
                <button
                  key={ph.id}
                  type="button"
                  data-phoneme-id={ph.id}
                  onClick={() => setPhonemeIdx(idx)}
                  aria-label={ph.category === 'special' ? `Выбрать букву ${ph.letter}` : `Выбрать звук ${ph.letter}`}
                  className={`btn-toy w-11 h-11 rounded-xl font-display font-black text-lg cursor-pointer whitespace-nowrap shrink-0 border-2 border-b-4 ${
                    active
                      ? phVowel
                        ? 'bg-rose-500 text-white border-rose-700'
                        : 'bg-sky-500 text-white border-sky-700'
                      : phVowel
                        ? 'bg-rose-50 text-rose-800 border-rose-200 hover:border-rose-400'
                        : 'bg-sky-50 text-sky-900 border-sky-200 hover:border-sky-400'
                  }`}
                >
                  {ph.letter}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Sound Card & Tracing Canvas */}
        <div className="lg:col-span-7 hc-surface bg-white/95 border-2 border-sky-200 rounded-3xl p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span
                className={`font-display w-24 h-24 rounded-3xl border-2 border-b-4 flex items-center justify-center text-6xl font-black ${
                  isVowel
                    ? 'bg-rose-50 text-rose-600 border-rose-300'
                    : 'bg-sky-50 text-sky-700 border-sky-300'
                }`}
              >
                {unit.letter}
              </span>

              {unit.sampleWord && (
                <button
                  type="button"
                  onClick={() => speakRussian(unit.sampleWord.toLowerCase(), soundEnabled, 0.85, 'word')}
                  aria-label={`Послушать слово-пример: ${unit.sampleWord}`}
                  className="btn-toy flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-amber-50/90 border-2 border-b-4 border-amber-200 hover:bg-amber-100 text-left cursor-pointer"
                >
                  {SAMPLE_WORD_ILLUSTRATIONS[unit.sampleWord.toLowerCase()] && (
                    <StoryIllustration
                      illustrationKey={SAMPLE_WORD_ILLUSTRATIONS[unit.sampleWord.toLowerCase()]}
                      alt={unit.sampleWord}
                      className="w-12 h-10 rounded-xl shrink-0"
                    />
                  )}
                  <div className="pr-1">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-amber-700">Пример</div>
                    <div className="inline-flex items-center gap-1 font-display text-sm font-black text-slate-900">
                      <Volume2 className="w-3.5 h-3.5 text-amber-700" />
                      {unit.sampleWord}
                    </div>
                  </div>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleSpeakSound}
              aria-label={isSpecial ? `Прослушать пояснение о букве ${unit.letter}` : `Послушать звук ${unit.soundCue}`}
              className="btn-toy inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-sky-500 text-white font-display font-extrabold border-b-4 border-sky-700 hover:bg-sky-600 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-5 h-5" />
              Слушать звук
            </button>
          </div>

          <details className="rounded-2xl bg-amber-50/80 border border-amber-200 px-4 py-3 text-sm text-amber-950">
            <summary className="cursor-pointer font-bold">Подсказка взрослому</summary>
            <p className="mt-2">{unit.parentTip}</p>
            <p className="mt-2">Пример: {unit.sampleWord}</p>
          </details>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-800">
                <Pencil className="w-4 h-4 text-sky-600" />
                Обведи букву пальцем
              </div>
              <button
                type="button"
                onClick={handleClearCanvas}
                className="btn-toy inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-sm font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Очистить
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="relative w-[200px] h-[200px] shrink-0">
                <canvas
                  ref={canvasRef}
                  width={200}
                  height={200}
                  data-testid="letter-tracing-canvas"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                  className="w-[200px] h-[200px] rounded-3xl border-2 border-dashed border-sky-300 bg-sky-50/30 touch-none cursor-crosshair"
                />
                {!hasTraced && unit.strokes[0]?.[0] && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
                    style={{
                      left: `${(unit.strokes[0][0][0] / 200) * 100}%`,
                      top: `${(unit.strokes[0][0][1] / 200) * 100}%`,
                    }}
                  >
                    <span
                      className={`w-6 h-6 rounded-full animate-ping opacity-55 ${
                        isVowel ? 'bg-rose-400' : 'bg-sky-400'
                      }`}
                    />
                  </span>
                )}
              </div>
              <div className="text-sm text-slate-600">
                {hasTraced ? (
                  <div className="animate-card-pop inline-flex items-center gap-2 text-emerald-700 font-bold">
                    <CheckCircle2 className="w-5 h-5" />
                    Готово!
                  </div>
                ) : (
                  <p>Веди от мигающей точки по стрелке</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Quick Sound Recognition Check */}
        <div className="lg:col-span-5 hc-surface bg-white/95 border-2 border-amber-200 rounded-3xl p-6 space-y-5 shadow-sm">
          <h3 className="font-display text-2xl font-black text-slate-900">
            {hasSingleSound ? 'Поймай звук на слух' : `Где буква «${unit.letter}»?`}
          </h3>

          <button
            type="button"
            onClick={handleSpeakQuizPrompt}
            aria-label={isSpecial ? `Повторить задание о букве ${unit.letter}` : `Послушать задание: звук ${unit.soundCue}`}
            className="btn-toy w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-sky-50 text-sky-900 border-2 border-b-4 border-sky-200 font-display font-extrabold hover:bg-sky-100 cursor-pointer"
          >
            <Volume2 className="w-5 h-5 text-sky-600" />
            Послушать задание
          </button>

          <div className="grid grid-cols-3 gap-3">
            {quizChoices.map((choice) => {
              const choiceVowel = choice.category === 'vowel';
              return (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => handleQuizSelect(choice)}
                  aria-label={`Буква ${choice.letter}`}
                  className={`btn-toy h-24 rounded-2xl border-2 border-b-4 font-display text-4xl font-black cursor-pointer ${
                    choiceVowel
                      ? 'bg-rose-50/80 border-rose-200 text-rose-700 hover:border-rose-400 hover:bg-rose-100/70'
                      : 'bg-sky-50/80 border-sky-200 text-sky-800 hover:border-sky-400 hover:bg-sky-100/70'
                  }`}
                >
                  {choice.letter}
                </button>
              );
            })}
          </div>

          {quizResult === 'correct' && (
            <div className="animate-card-pop rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-950 font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                Верно!
              </div>
              <button
                type="button"
                onClick={() => {
                  if (phonemeIdx < PHONEMES.length - 1) {
                    setPhonemeIdx((i) => i + 1);
                  } else {
                    onFinishMicroLesson();
                  }
                  scrollPageToTop();
                }}
                className="btn-toy w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 text-white font-display font-extrabold border-b-4 border-emerald-800 hover:bg-emerald-700 cursor-pointer"
              >
                {phonemeIdx < PHONEMES.length - 1 ? 'Дальше' : 'Готово'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {quizResult === 'retry' && (
            <div className="animate-gentle-wobble rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 text-sm text-amber-950 font-medium">
              Ещё раз
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

